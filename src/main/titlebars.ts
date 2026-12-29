/**
 * Paski tytułu macOS nałożone na okna ze zwykłym paskiem Windows.
 * Mysz łapie tylko nad trzema przyciskami i nad ukrytymi przyciskami Windows. Resztę paska obsługuje samo okno,
 * więc przeciąganie, przyciąganie do krawędzi, dwuklik i menu okna działają natywnie.
 */
import { BrowserWindow, screen, type WebContents } from 'electron'
import { join } from 'node:path'
import { language, t } from '../shared/i18n'
import type { TitleBarOp, TitleBarState } from '../shared/types'
import * as genie from './genie'
import * as win32 from './win32'

interface Overlay {
  target: number
  window: BrowserWindow
  sent: string
  bounds: string
  ready: boolean
  rect: win32.PhysicalRect | null
  catching: boolean
  /** Ile razy z rzędu nie udało się odczytać paska widocznego okna. */
  misses: number
}

const LIMIT = 12
const overlays = new Map<number, Overlay>()
/** Załadowana nakładka na zapas. Dzięki niej nowe okno od razu dostaje nasz pasek, bez błysku windowsowego. */
let spare: Overlay | null = null
let timer: NodeJS.Timeout | null = null
let fastUntil = 0
let theme = false
let mouse: NodeJS.Timeout | null = null
let drag: { target: number; dx: number; dy: number } | null = null

/** Przełącza łapanie myszy według położenia kursora. Zdarzenia przekazywane przez Electrona bywały zawodne. */
function watchMouse(): void {
  const c = screen.dipToScreenPoint(screen.getCursorScreenPoint())
  if (drag) {
    if (win32.pressed().mouse) win32.moveWindow(drag.target, c.x - drag.dx, c.y - drag.dy)
    else drag = null
    fastUntil = Date.now() + 200
  }
  for (const o of overlays.values()) {
    if (o.window.isDestroyed()) continue
    const r = o.rect
    const scale = r ? r.width / o.window.getBounds().width : 1
    const x = r ? c.x - r.x : -1
    const inside = !!r && c.y >= r.y && c.y < r.y + r.height && x >= 0 && x < r.width && (x < 82 * scale || x >= r.width - 142 * scale)
    const catching = inside || (o.catching && drag?.target === o.target)
    if (catching === o.catching) continue
    o.catching = catching
    o.window.setIgnoreMouseEvents(!catching)
  }
}

const handle = (w: BrowserWindow): number => Number(w.getNativeWindowHandle().readBigInt64LE(0))

function create(): Overlay {
  const window = new BrowserWindow({
    width: 300, height: 32, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false,
    resizable: false, movable: false, minimizable: false, maximizable: false, skipTaskbar: true, focusable: false,
    title: t('ArgoDock: pasek okna', 'ArgoDock: title bar'),
    webPreferences: { preload: join(__dirname, '../preload/index.cjs'), sandbox: true, backgroundThrottling: false }
  })
  window.setIgnoreMouseEvents(true)
  window.on('page-title-updated', (e) => e.preventDefault())
  window.webContents.on('render-process-gone', () => setImmediate(() => window.destroy()))
  const overlay: Overlay = { target: 0, window, sent: '', bounds: '', ready: false, rect: null, catching: false, misses: 0 }
  window.webContents.once('did-finish-load', () => {
    overlay.ready = true
    follow(overlay)
  })
  const dev = process.env.ELECTRON_RENDERER_URL
  if (dev) void window.loadURL(`${dev}/titlebar.html`)
  else void window.loadFile(join(__dirname, '../renderer/titlebar.html'))
  return overlay
}

function take(target: number): Overlay {
  const overlay = spare && !spare.window.isDestroyed() ? spare : create()
  spare = null
  overlay.target = target
  return overlay
}

function follow(o: Overlay): void {
  if (!o.target || !o.ready || o.window.isDestroyed()) return
  const bar = win32.titleBar(o.target)
  // Zajęta aplikacja potrafi na moment nie odpowiedzieć. Chowanie paska od razu dawało mignięcie.
  if (!bar && win32.isShown(o.target) && !win32.isMinimized(o.target) && ++o.misses < 4) return
  if (bar) o.misses = 0
  o.rect = bar?.rect ?? null
  if (!bar) {
    if (o.window.isVisible()) o.window.hide()
    o.bounds = ''
    return
  }
  const key = Object.values(bar.rect).join()
  if (key !== o.bounds) {
    o.bounds = key
    fastUntil = Date.now() + 400
    o.window.setBounds(screen.screenToDipRect(null, bar.rect))
  }
  const state: TitleBarState = {
    title: bar.title, language: language(), active: bar.active, maximized: bar.maximized, dark: theme,
    canMinimize: bar.canMinimize, canMaximize: bar.canMaximize, canClose: bar.canClose
  }
  const json = JSON.stringify(state)
  if (json !== o.sent) {
    o.sent = json
    o.window.webContents.send('titlebar', state)
  }
  if (!o.window.isVisible()) o.window.showInactive()
  win32.keepClickable(handle(o.window))
  win32.placeAbove(handle(o.window), o.target)
}

genie.onWindowMoved(() => {
  fastUntil = Date.now() + 500
  if (!timer) return
  clearTimeout(timer)
  tick()
})

function tick(): void {
  for (const o of overlays.values()) follow(o)
  // Szybko tylko wtedy, gdy któreś okno się rusza.
  timer = setTimeout(tick, Date.now() < fastUntil ? 8 : 60)
}

/** Dopasowuje nakładki do listy otwartych okien. */
export function syncTitleBars(windows: win32.NativeWindow[], enabled: boolean, dark: boolean): void {
  theme = dark
  const wanted = new Set(
    enabled ? windows.filter((w) => overlays.has(w.hwnd) || (!w.minimized && win32.titleBar(w.hwnd))).slice(0, LIMIT).map((w) => w.hwnd) : []
  )
  for (const [target, o] of overlays) {
    if (wanted.has(target) && !o.window.isDestroyed()) continue
    overlays.delete(target)
    if (!o.window.isDestroyed()) o.window.destroy()
  }
  for (const target of wanted) {
    if (overlays.has(target)) continue
    const overlay = take(target)
    overlays.set(target, overlay)
    follow(overlay)
  }
  if (enabled && (!spare || spare.window.isDestroyed())) spare = create()
  if (!enabled && spare) {
    if (!spare.window.isDestroyed()) spare.window.destroy()
    spare = null
  }
  if (overlays.size && !timer) {
    tick()
    mouse = setInterval(watchMouse, 15)
  }
  if (!overlays.size && timer) {
    clearTimeout(timer)
    timer = null
    if (mouse) clearInterval(mouse)
    mouse = null
  }
}

const bySender = (sender: WebContents): Overlay | undefined =>
  [...overlays.values()].find((o) => !o.window.isDestroyed() && o.window.webContents.id === sender.id)

export function titleBarAction(sender: WebContents, op: TitleBarOp): void {
  const o = bySender(sender)
  if (!o) return
  if (op === 'close') win32.closeWindow(o.target)
  else if (op === 'minimize') void genie.minimize(o.target)
  else if (op === 'maximize') win32.toggleMaximize(o.target)
  else if (op === 'focus') win32.activateWindow(o.target)
  else if (op === 'menu') {
    const p = screen.dipToScreenPoint(screen.getCursorScreenPoint())
    win32.systemMenu(o.target, p.x, p.y)
  } else if (o.rect) {
    const p = screen.dipToScreenPoint(screen.getCursorScreenPoint())
    drag = { target: o.target, dx: p.x - o.rect.x, dy: p.y - o.rect.y }
  }
}
