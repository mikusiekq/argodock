import { t } from '../shared/i18n'
import { BrowserWindow, desktopCapturer, nativeImage, screen, type Display, type WebContents } from 'electron'
import { existsSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { BAR_HEIGHT, DOCK_GAP, type DesktopState, type GlassSource } from '../shared/types'
import { config } from './config'
import * as win32 from './win32'

type Kind = 'topbar' | 'dock' | 'desktop'

interface Panel {
  kind: Kind
  displayId: number
  window: BrowserWindow
  popup: boolean
  hidden: boolean
  covered: boolean
  /** Czy okno ma łapać mysz, zamiast przepuszczać ją do okien pod spodem. */
  catching: boolean
  inside: boolean
}

const panels: Panel[] = []

const handle = (w: BrowserWindow): number => Number(w.getNativeWindowHandle().readBigInt64LE(0))
const displayOf = (p: Panel): Display | undefined => screen.getAllDisplays().find((d) => d.id === p.displayId)

export const panelFor = (sender: WebContents): Panel | undefined =>
  panels.find((p) => !p.window.isDestroyed() && p.window.webContents.id === sender.id)

export function displayFor(sender: WebContents): Display | undefined {
  const p = panelFor(sender)
  return p && displayOf(p)
}

/** Baner pokazuje się na głównym ekranie, tak jak w macOS. */
export function sendBanner(item: unknown): void {
  const primary = screen.getPrimaryDisplay().id
  const bar = panels.find((p) => p.kind === 'topbar' && p.displayId === primary) ?? panels.find((p) => p.kind === 'topbar')
  if (bar && !bar.window.isDestroyed()) bar.window.webContents.send('banner', item)
}

/** Wysyła do Docka na monitorze, na którym leży prostokąt. Zwraca false, gdy nie ma tam widocznego Docka. */
export function sendToDock(rect: win32.PhysicalRect, channel: string, value: unknown): boolean {
  const { id } = screen.getDisplayMatching(screen.screenToDipRect(null, rect))
  const dock = panels.find((p) => p.kind === 'dock' && p.displayId === id && !p.hidden && !p.window.isDestroyed())
  dock?.window.webContents.send(channel, value)
  return !!dock
}

export function sendDesktop(state: DesktopState): void {
  for (const p of panels) {
    if (p.kind === 'desktop' && !p.window.isDestroyed()) p.window.webContents.send('desktop', { ...state, displayId: p.displayId })
  }
}

export function broadcast(channel: string, value?: unknown): void {
  for (const p of panels) if (!p.window.isDestroyed()) p.window.webContents.send(channel, value)
}

/** Dolna krawędź Docka: nad paskiem zadań, jeśli ten jest widoczny. */
function floor(d: Display): number {
  const bottom = d.bounds.y + d.bounds.height
  for (const r of win32.taskbarRects()) {
    const bar = screen.screenToDipRect(null, r)
    const onDisplay = bar.x + bar.width / 2 >= d.bounds.x && bar.x + bar.width / 2 < d.bounds.x + d.bounds.width
    if (onDisplay && bar.y > d.bounds.y + d.bounds.height / 2) return Math.min(bottom, bar.y)
  }
  return bottom
}

function bounds(kind: Kind, d: Display): Electron.Rectangle {
  if (kind === 'desktop') return d.bounds
  // Dock sięga prawie do góry, bo panel aplikacji otwiera się na środku ekranu.
  const height = kind === 'dock' ? floor(d) - d.bounds.y - BAR_HEIGHT : Math.round(Math.min(900, d.bounds.height * 0.86))
  const y = kind === 'topbar' ? d.bounds.y : floor(d) - height
  return { x: d.bounds.x, y, width: d.bounds.width, height }
}

function create(kind: Kind, d: Display): Panel {
  const window = new BrowserWindow({
    ...bounds(kind, d),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    alwaysOnTop: kind !== 'desktop',
    title: { dock: 'ArgoDock: Dock', topbar: t('ArgoDock: pasek menu', 'ArgoDock: menu bar'), desktop: t('ArgoDock: biurko', 'ArgoDock: desktop') }[kind],
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      sandbox: true,
      backgroundThrottling: false
    }
  })
  if (kind !== 'desktop') window.setAlwaysOnTop(true, 'screen-saver')
  window.setIgnoreMouseEvents(true)
  window.on('page-title-updated', (e) => e.preventDefault())
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (e) => e.preventDefault())
  // Okno bez działającej strony nie reaguje, a mogłoby dalej zasłaniać ekran przed myszą. Po chwili powstaje nowe.
  window.webContents.on('render-process-gone', () => setImmediate(() => window.destroy()))
  window.on('unresponsive', () => window.webContents.forcefullyCrashRenderer())

  const panel: Panel = { kind, displayId: d.id, window, popup: false, hidden: false, covered: false, catching: false, inside: false }
  window.once('ready-to-show', () => {
    // setBounds po utworzeniu: monitory o różnym skalowaniu potrafią przekłamać rozmiar startowy.
    window.setBounds(bounds(kind, d))
    if (kind === 'desktop') {
      win32.pinToDesktop(handle(window))
      window.showInactive()
      win32.pinToDesktop(handle(window))
      return
    }
    window.showInactive()
    window.setContentProtection(config.settings.liveGlass)
    reserve(panel)
  })

  const dev = process.env.ELECTRON_RENDERER_URL
  if (dev) void window.loadURL(`${dev}/${kind}.html`)
  else void window.loadFile(join(__dirname, `../renderer/${kind}.html`))
  return panel
}

/**
 * Po rezerwacji miejsca Windows odsuwa okna z zajętego pasa, także te, które go zajęły,
 * i nie zawsze o tym powiadamia. Dlatego pozycję sprawdzamy cyklicznie.
 */
export function keepInPlace(): void {
  // Restart Eksploratora zabiera ze sobą okno przypięte do biurka.
  if (panels.some((p) => p.window.isDestroyed())) return syncWindows()
  for (const p of panels) if (!p.hidden) place(p)
}

function place(p: Panel): void {
  const d = displayOf(p)
  if (!d || p.window.isDestroyed()) return
  const want = bounds(p.kind, d)
  const now = p.window.getBounds()
  const off = (['x', 'y', 'width', 'height'] as const).some((k) => Math.abs(now[k] - want[k]) > 1)
  if (off) p.window.setBounds(want)
}

function reserve(p: Panel): void {
  const d = displayOf(p)
  if (!d || p.window.isDestroyed() || p.kind === 'desktop') return
  const { reserveSpace, hideDock, iconSize } = config.settings
  const hwnd = handle(p.window)
  if (!reserveSpace || (p.kind === 'dock' && hideDock !== 'never')) return win32.releaseEdge(hwnd)
  const { x, y, width } = d.bounds
  if (p.kind === 'topbar') {
    win32.reserveEdge(hwnd, 'top', screen.dipToScreenRect(null, { x, y, width, height: BAR_HEIGHT }))
  } else {
    const height = iconSize + 24 + DOCK_GAP
    win32.reserveEdge(hwnd, 'bottom', screen.dipToScreenRect(null, { x, y: floor(d) - height, width, height }))
  }
}

/** Dopasowuje zestaw okien do podłączonych monitorów i ustawień. */
export function syncWindows(): void {
  const all = screen.getAllDisplays()
  const primary = screen.getPrimaryDisplay().id
  const wanted = all.filter((d) => config.settings.allDisplays || d.id === primary)
  const wants = (kind: Kind, id: number): boolean =>
    kind === 'desktop' ? config.settings.desktopIcons && all.some((d) => d.id === id) : wanted.some((d) => d.id === id)

  for (const p of [...panels]) {
    if (!p.window.isDestroyed() && wants(p.kind, p.displayId)) continue
    panels.splice(panels.indexOf(p), 1)
    if (p.popup) setPopup(p, false)
    if (p.window.isDestroyed()) continue
    win32.releaseEdge(handle(p.window))
    p.window.destroy()
  }
  for (const d of all) {
    for (const kind of ['desktop', 'topbar', 'dock'] as const) {
      if (!wants(kind, d.id)) continue
      const existing = panels.find((p) => p.displayId === d.id && p.kind === kind)
      if (!existing) {
        panels.push(create(kind, d))
        continue
      }
      place(existing)
      reserve(existing)
    }
  }
  sources = null
  broadcast('glass-changed')
}

export function applyGlassMode(): void {
  for (const p of panels) if (p.kind !== 'desktop') p.window.setContentProtection(config.settings.liveGlass)
  broadcast('glass-changed')
}

export function releaseAll(): void {
  for (const p of panels) if (!p.window.isDestroyed()) win32.releaseEdge(handle(p.window))
}

/** Sprawdza, czy okna aplikacji zachodzą na miejsce, w którym stoi Dock. */
export function updateCovered(windows: win32.NativeWindow[], items: number): void {
  for (const p of panels) {
    const d = displayOf(p)
    if (p.kind !== 'dock' || !d || p.window.isDestroyed()) continue
    const size = config.settings.iconSize
    const width = Math.min(d.bounds.width * 0.94, size * (items * 1.12 + 1))
    const height = size * 1.33 + DOCK_GAP
    const zone = screen.dipToScreenRect(null, {
      x: Math.round(d.bounds.x + (d.bounds.width - width) / 2),
      y: Math.round(floor(d) - height),
      width: Math.round(width),
      height: Math.round(height)
    })
    // Okna mają wokół siebie kilka pikseli niewidocznej ramki, stąd margines.
    const covered = windows.some(({ minimized, rect: r }) =>
      !minimized &&
      Math.min(r.x + r.width, zone.x + zone.width) - Math.max(r.x, zone.x) > 12 &&
      Math.min(r.y + r.height, zone.y + zone.height) - Math.max(r.y, zone.y) > 12
    )
    if (covered === p.covered) continue
    p.covered = covered
    p.window.webContents.send('covered', covered)
  }
}

/** Chowa oba okna na monitorze, na którym coś działa na pełnym ekranie. */
export function updateFullscreen(fg: win32.ForegroundInfo): void {
  for (const p of panels) {
    const d = displayOf(p)
    if (!d || p.window.isDestroyed() || p.kind === 'desktop') continue
    const s = screen.dipToScreenRect(null, d.bounds)
    const r = fg.rect
    const covers =
      !fg.own && !fg.desktop && !fg.captioned &&
      r.x <= s.x && r.y <= s.y && r.x + r.width >= s.x + s.width && r.y + r.height >= s.y + s.height
    if (covers === p.hidden) continue
    p.hidden = covers
    p.window.webContents.send('visible', !covers)
    if (covers) p.window.hide()
    else {
      p.window.showInactive()
      p.window.setAlwaysOnTop(true, 'screen-saver')
      p.window.setContentProtection(config.settings.liveGlass)
    }
  }
}

// ---------------------------------------------------------------- wejście

export function setCatching(p: Panel, on: boolean): void {
  p.catching = on
  if (!p.window.isDestroyed()) p.window.setIgnoreMouseEvents(!on)
}

let lastCursor = ''
let lastPulse = 0

/**
 * Mówi oknom, gdzie jest kursor. Przezroczyste okna nie dostają zdarzeń myszy, a przekazywanie ich przez Electrona
 * i samo „puszczenie przycisku" potrafią zginąć. Okno Docka zajmuje prawie cały ekran, więc zostawione w trybie
 * łapania blokowało wszystkie kliknięcia. Dlatego stan bierzemy wprost z systemu i co chwilę go potwierdzamy.
 */
export function watchCursor(): void {
  const c = screen.getCursorScreenPoint()
  const down = win32.pressed().mouse
  const now = Date.now()
  const pulse = now - lastPulse >= 300
  const key = `${c.x},${c.y},${down}`
  if (key === lastCursor && !pulse) return
  lastCursor = key
  if (pulse) lastPulse = now
  for (const p of panels) {
    if (p.window.isDestroyed()) continue
    const b = p.window.getBounds()
    const inside = !p.hidden && c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height
    if (!inside && !p.inside && !pulse) continue
    p.inside = inside
    if (pulse && !p.hidden) win32.keepClickable(handle(p.window))
    if (pulse && win32.clickThrough(handle(p.window)) === p.catching) setCatching(p, p.catching)
    p.window.webContents.send('cursor', { x: c.x - b.x, y: c.y - b.y, inside, down, catching: p.catching })
  }
}

let watcher: NodeJS.Timeout | null = null

/** Okna nie biorą fokusu, więc kliknięcia poza nimi trzeba wykryć samemu. */
export function setPopup(p: Panel, open: boolean): void {
  p.popup = open
  if (open) for (const other of panels) if (other !== p && other.popup) other.window.webContents.send('dismiss')
  const needed = panels.some((x) => x.popup)
  if (needed && !watcher) watcher = setInterval(watchOutside, 40)
  if (!needed && watcher) {
    clearInterval(watcher)
    watcher = null
  }
}

function watchOutside(): void {
  const { mouse, escape } = win32.pressed()
  if (!mouse && !escape) return
  const c = screen.getCursorScreenPoint()
  for (const p of panels) {
    if (!p.popup || p.window.isDestroyed()) continue
    const b = p.window.getBounds()
    const inside = c.x >= b.x && c.x < b.x + b.width && c.y >= b.y && c.y < b.y + b.height
    if (escape || !inside) p.window.webContents.send('dismiss')
  }
}

export function setKeyboard(p: Panel, on: boolean): void {
  p.window.setFocusable(on)
  if (on) {
    p.window.focus()
    // Po klawiszu Windows fokus ma inna aplikacja i samo focus() nie wystarcza, żeby go przejąć.
    win32.activateWindow(handle(p.window))
  }
  else p.window.blur()
  // setFocusable przywraca przycisk na pasku zadań, więc trzeba go znowu ukryć.
  p.window.setSkipTaskbar(true)
}

export function summon(kind: Kind, sender: WebContents): void {
  const displayId = panelFor(sender)?.displayId ?? screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).id
  panels.find((p) => p.kind === kind && p.displayId === displayId && !p.window.isDestroyed())?.window.webContents.send('summon')
}

/** Dock pod kursorem, a gdy go tam nie ma albo jest schowany przez pełny ekran, żaden. */
function dockAtCursor(): Panel | undefined {
  const docks = panels.filter((p) => p.kind === 'dock' && !p.window.isDestroyed())
  const { id } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const dock = docks.find((p) => p.displayId === id) ?? docks[0]
  return dock?.hidden ? undefined : dock
}
export const canSummon = (): boolean => !!dockAtCursor()
/** Pasek menu na monitorze z kursorem. W aplikacji pełnoekranowej jest schowany i wtedy klawisze głośności zostają w Windows. */
const barAtCursor = (): Panel | undefined => {
  const bars = panels.filter((p) => p.kind === 'topbar' && !p.window.isDestroyed())
  const { id } = screen.getDisplayNearestPoint(screen.getCursorScreenPoint())
  const bar = bars.find((p) => p.displayId === id) ?? bars[0]
  return bar?.hidden ? undefined : bar
}
export const canShowVolume = (): boolean => !!barAtCursor()
export const showVolume = (): void => barAtCursor()?.window.webContents.send('volume')
export const summonAtCursor = (): void => dockAtCursor()?.window.webContents.send('summon')

// ---------------------------------------------------------------- źródło obrazu dla szkła

let sources: Promise<Electron.DesktopCapturerSource[]> | null = null
const wallpapers = new Map<string, string>()

/** Ścieżka i czas zmiany pliku: pokaz slajdów potrafi podmieniać obraz pod tą samą nazwą. */
function wallpaperKey(d: Display): string {
  const s = screen.dipToScreenRect(null, d.bounds)
  const path = win32.wallpaperAt(s.x + s.width / 2, s.y + s.height / 2)
  return path && existsSync(path) ? `${path}|${statSync(path).mtimeMs}` : ''
}

let lastWallpapers = ''
export function watchWallpaper(): void {
  const now = screen.getAllDisplays().map(wallpaperKey).join('\n')
  if (lastWallpapers && now !== lastWallpapers) {
    wallpapers.clear()
    broadcast('glass-changed')
  }
  lastWallpapers = now
}

function wallpaperUrl(d: Display): string | null {
  const key = wallpaperKey(d)
  if (!key) return null
  if (!wallpapers.has(key)) {
    const path = key.slice(0, key.lastIndexOf('|'))
    const image = nativeImage.createFromPath(path)
    if (image.isEmpty()) return null
    const { width } = image.getSize()
    const small = width > 1920 ? image.resize({ width: 1920 }) : image
    wallpapers.set(key, `data:image/jpeg;base64,${small.toJPEG(88).toString('base64')}`)
  }
  return wallpapers.get(key)!
}

export async function glassSource(sender: WebContents): Promise<GlassSource> {
  const p = panelFor(sender)
  const d = (p && displayOf(p)) ?? screen.getPrimaryDisplay()
  const b = p ? bounds(p.kind, d) : d.bounds
  let id: string | null = null
  if (config.settings.liveGlass) {
    sources ??= desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } })
    const list = await sources.catch(() => [])
    id = list.find((s) => s.display_id === String(d.id))?.id ?? null
  }
  return {
    screen: id,
    wallpaper: wallpaperUrl(d),
    offsetX: b.x - d.bounds.x,
    offsetY: b.y - d.bounds.y,
    screenWidth: d.bounds.width,
    screenHeight: d.bounds.height
  }
}
