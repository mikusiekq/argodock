import { app, nativeImage, shell } from 'electron'
import { spawn } from 'node:child_process'
import { basename, extname } from 'node:path'
import { t } from '../shared/i18n'
import { DOWNLOADS, FINDER, type DockApp, type IconImage, type RunningApp } from '../shared/types'
import { config } from './config'
import * as win32 from './win32'

let installed: DockApp[] = []
let scannedAt = 0
let fromDesktop: DockApp[] = []

export function setDesktopApps(list: DockApp[]): void {
  fromDesktop = list
}

export function scanInstalled(): DockApp[] {
  installed = win32
    .listInstalledApps()
    .map(({ aumid, name, exe }) => ({ id: aumid, name, aumid, exe: /\.exe$/i.test(exe) ? exe : undefined }))
    // Menu Start zawiera też dokumentację i linki do stron producentów.
    .filter((a) => !/^https?:|\.(url|html?|chm|txt|pdf)$/i.test(a.aumid) && !/uninstall|odinstaluj/i.test(a.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'pl'))
  scannedAt = Date.now()
  return installed
}

export function installedApps(): DockApp[] {
  if (Date.now() - scannedAt > 120_000) setTimeout(scanInstalled, 600)
  const known = new Set(installed.map((a) => a.name.toLowerCase()))
  const extra = fromDesktop.filter((a) => !known.has(a.name.toLowerCase()))
  return [...installed, ...extra].sort((a, b) => a.name.localeCompare(b.name, 'pl'))
}

const same = (a?: string, b?: string): boolean => !!a && !!b && a.toLowerCase() === b.toLowerCase()

function find(list: DockApp[], w: { exe: string; aumid: string }): DockApp | undefined {
  return list.find((a) => same(a.aumid, w.aumid)) ?? list.find((a) => same(a.exe, w.exe))
}

export function nameForAumid(aumid: string): string {
  if (/SystemToast/i.test(aumid)) return t('System Windows', 'Windows')
  return installed.find((a) => same(a.aumid, aumid))?.name ?? aumid.split(/[!\\]/)[0].split('_')[0].split('.').at(-1)!
}

/** Aplikacja o danym identyfikatorze, nawet jeśli nie ma jej w menu Start. */
export const byAumid = (aumid: string): DockApp | undefined => installed.find((a) => same(a.aumid, aumid))

const names = new Map<string, string>()

function nameFor(exe: string, title: string): string {
  const base = basename(exe, extname(exe))
  // Środowiska uruchomieniowe nic nie mówią o aplikacji, tytuł okna owszem.
  if (/^(javaw?|pythonw?|electron|node)$/i.test(base)) return title
  let name = names.get(exe)
  if (name === undefined) {
    name = win32.fileDescription(exe).trim() || base
    names.set(exe, name)
  }
  return name
}

/** Grupuje okna w aplikacje i mówi, która z nich jest na pierwszym planie. */
export function runningApps(windows: win32.NativeWindow[], activeHwnd: number): { running: RunningApp[]; active: DockApp | null } {
  const groups = new Map<string, RunningApp>()
  let active: DockApp | null = null
  for (const w of windows) {
    let info: DockApp
    if (basename(w.exe).toLowerCase() === 'explorer.exe') {
      info = { id: FINDER, name: 'Finder' }
    } else {
      const known = find(config.pinned ?? [], w) ?? find(installed, w)
      info = known ?? { id: w.aumid || w.exe, name: nameFor(w.exe, w.title), aumid: w.aumid || undefined, exe: w.exe }
    }
    if (!info.id) continue
    let group = groups.get(info.id)
    if (!group) {
      group = { ...info, windows: [] }
      groups.set(info.id, group)
    }
    group.windows.push({ hwnd: w.hwnd, title: w.title, minimized: w.minimized })
    if (w.hwnd === activeHwnd) active = info
  }
  for (const g of groups.values()) g.windows.sort((a, b) => a.hwnd - b.hwnd)
  // Kolejność z-order zmienia się przy każdym kliknięciu, a Dock ma stać w miejscu.
  const running = [...groups.values()].sort((a, b) => a.windows[0].hwnd - b.windows[0].hwnd)
  return { running, active }
}

export async function defaultPins(): Promise<DockApp[]> {
  const pins: DockApp[] = []
  const add = (a?: DockApp): void => {
    if (a && !pins.some((p) => p.id === a.id)) pins.push(a)
  }
  const byId = (pattern: RegExp): DockApp | undefined => installed.find((a) => pattern.test(a.id))
  try {
    const browser = await app.getApplicationInfoForProtocol('https://')
    add(installed.find((a) => same(a.exe, browser.path)))
  } catch {
    // Brak domyślnej przeglądarki to nie błąd, Dock po prostu jej nie pokaże.
  }
  add(byId(/OutlookForWindows|windowscommunicationsapps.*mail/i))
  add(byId(/Microsoft\.Windows\.Photos_|OneDrive\.Photos/i))
  add(byId(/WindowsNotepad/i))
  add(byId(/WindowsCalculator/i))
  add(byId(/WindowsTerminal_/i))
  add(byId(/WindowsStore_/i))
  add(byId(/immersivecontrolpanel/i))
  return pins
}

export function lookup(id: string, running: RunningApp[]): DockApp | undefined {
  return config.pinned?.find((a) => a.id === id) ?? installed.find((a) => a.id === id) ?? fromDesktop.find((a) => a.id === id) ?? running.find((a) => a.id === id)
}

export function launch(target: DockApp): void {
  if (target.id === FINDER) explorer('shell:MyComputerFolder')
  else if (target.aumid && installed.some((a) => a.aumid === target.aumid)) explorer(`shell:AppsFolder\\${target.aumid}`)
  else if (target.path ?? target.exe) void shell.openPath((target.path ?? target.exe)!)
}

export function explorer(argument: string): void {
  spawn('explorer.exe', [argument], { detached: true, stdio: 'ignore' }).unref()
}

export function appFromPath(path: string): DockApp {
  const name = basename(path, extname(path))
  if (extname(path).toLowerCase() !== '.lnk') return { id: path, name, path, exe: path }
  let exe: string | undefined
  try {
    exe = shell.readShortcutLink(path).target || undefined
  } catch {
    // Skrót bez zwykłego celu (np. do aplikacji ze Sklepu) nadal da się otworzyć.
  }
  const known = exe && installed.find((a) => same(a.exe, exe))
  return known || { id: path, name, path, exe }
}

// ---------------------------------------------------------------- ikony

const icons = new Map<string, Promise<IconImage | null>>()
let queue: Promise<unknown> = Promise.resolve()

/** Ikona pliku z biurka, z pominięciem wyszukiwania na liście aplikacji. */
export const fileIcon = (id: string, path: string): Promise<IconImage | null> => iconFor(id, { id, name: '', path })

export function iconFor(id: string, target: DockApp | undefined): Promise<IconImage | null> {
  let icon = icons.get(id)
  if (!icon) {
    // Po jednej na obrót pętli, żeby panel z setką aplikacji nie zatrzymał Docka.
    icon = queue.then(
      () => new Promise<IconImage | null>((done) => setImmediate(() => done(render(id, target))))
    )
    queue = icon
    icons.set(id, icon)
    void icon.then((result) => result ?? icons.delete(id))
  }
  return icon
}

function isTiny(pixels: Buffer, size: number): boolean {
  const lo = size * 0.36
  const hi = size * 0.64
  let content = false
  for (let y = 8; y < size - 8; y += 2) {
    for (let x = 8; x < size - 8; x += 2) {
      if (pixels[(y * size + x) * 4 + 3] < 40) continue
      if (x < lo || x > hi || y < lo || y > hi) return false
      content = true
    }
  }
  return content
}

function render(id: string, target: DockApp | undefined): IconImage | null {
  const sources =
    id === DOWNLOADS
      ? [app.getPath('downloads')]
      : [
          target?.aumid && `shell:AppsFolder\\${target.aumid}`,
          target?.exe,
          target?.path
        ]
  for (const source of sources) {
    let size = 256
    let pixels = source ? win32.shellIcon(source, size) : null
    if (!source || !pixels) continue
    if (isTiny(pixels, size)) {
      // Program ma tylko małą ikonę, a Windows wkleił ją na środek dużej, pustej ramki.
      const small = win32.shellIcon(source, 48)
      if (small) [pixels, size] = [small, 48]
    }
    const data = pixels
    const alpha = (x: number, y: number): number => data[(y * size + x) * 4 + 3]
    let left = size, top = size, right = -1, bottom = -1, solid = 0, light = 0
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const a = alpha(x, y)
        if (a < 12) continue
        if (a > 200) {
          solid++
          const at = (y * size + x) * 4
          if (Math.min(data[at], data[at + 1], data[at + 2]) > 215) light++
        }
        if (x < left) left = x
        if (x > right) right = x
        if (y < top) top = y
        if (y > bottom) bottom = y
      }
    }
    if (right < 0) continue
    const width = right - left + 1
    const height = bottom - top + 1
    const crop = nativeImage
      .createFromBitmap(data, { width: size, height: size })
      .crop({ x: left, y: top, width, height })
    const square = Math.abs(width - height) <= 6
    const inset = Math.round(width * 0.16)
    const corners = [
      alpha(left + 2, top + inset), alpha(right - 2, top + inset),
      alpha(left + 2, bottom - inset), alpha(right - 2, bottom - inset),
      alpha(left + inset, top + 2), alpha(right - inset, bottom - 2)
    ]
    const fullBleed = square && solid / (width * height) > 0.93 && corners.every((a) => a > 200)
    return { url: crop.toDataURL(), fullBleed, pale: light > solid * 0.92 }
  }
  return null
}
