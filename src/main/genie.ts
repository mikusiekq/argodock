/**
 * Minimalizowanie „jak z butelki": zdjęcie okna wpada do ikony w Docku, a przy przywracaniu z niej wychodzi.
 * Animację rysuje okno Docka, tutaj powstaje zdjęcie i pilnowana jest kolejność.
 */
import { screen } from 'electron'
import type { GenieShot } from '../shared/types'
import { config } from './config'
import * as win32 from './win32'
import { sendToDock } from './windows'

interface Shot {
  image: win32.WindowShot
  time: number
}

const KEEP = 4
const shots = new Map<number, Shot>()
const restoring = new Map<number, NodeJS.Timeout>()
let appOf: (hwnd: number) => string | undefined = () => undefined
let armed = 0
let capturing = false
let timer: NodeJS.Timeout | null = null
let quietUntil = 0

const enabled = (): boolean => config.settings.windowAnimations

function remember(hwnd: number, image: win32.WindowShot): void {
  shots.delete(hwnd)
  shots.set(hwnd, { image, time: Date.now() })
  // Jedno zdjęcie to kilka megabajtów, więc trzymamy tylko ostatnie.
  while (shots.size > KEEP) shots.delete(shots.keys().next().value!)
}

function load(hwnd: number): boolean {
  const shot = shots.get(hwnd)
  const app = appOf(hwnd)
  if (!shot || !app) return false
  const { rect, ...image } = shot.image
  const message: GenieShot = { hwnd, app, ...image, rect: screen.screenToDipRect(null, rect) }
  return sendToDock(rect, 'genie-load', message)
}

const play = (hwnd: number, reverse: boolean): boolean => {
  const shot = shots.get(hwnd)
  return !!shot && sendToDock(shot.image.rect, 'genie-play', { hwnd, reverse })
}

/** Zdjęcie z limitem czasu: zawieszona aplikacja nie może zablokować minimalizowania. */
const capture = (hwnd: number): Promise<win32.WindowShot | null> =>
  Promise.race([win32.captureWindow(hwnd), new Promise<null>((r) => setTimeout(r, 300, null))]).catch(() => null)

function silence(ms: number): void {
  quietUntil = Date.now() + ms
  win32.setMinimizeAnimation(false)
}

export async function minimize(hwnd: number): Promise<void> {
  if (enabled()) {
    const image = await capture(hwnd)
    if (image) {
      remember(hwnd, image)
      if (load(hwnd) && play(hwnd, false)) {
        silence(500)
        // Najpierw pierwsza klatka animacji, potem znika prawdziwe okno. Inaczej widać mignięcie.
        await new Promise((r) => setTimeout(r, 45))
      }
    }
  }
  armed = 0
  win32.minimizeWindow(hwnd)
}

export function activate(hwnd: number): void {
  if (restoring.has(hwnd)) return
  if (enabled() && win32.isMinimized(hwnd) && load(hwnd) && play(hwnd, true)) {
    silence(1500)
    // Gdyby Dock nie odpowiedział, okno i tak musi wrócić.
    restoring.set(hwnd, setTimeout(() => finished(hwnd), 1000))
    return
  }
  win32.activateWindow(hwnd)
}

/** Dock zgłasza, że okno „wyszło" z ikony i można pokazać prawdziwe. */
export function finished(hwnd: number): void {
  const fallback = restoring.get(hwnd)
  if (!fallback) return
  clearTimeout(fallback)
  restoring.delete(hwnd)
  win32.activateWindow(hwnd)
}

/**
 * Przycisk minimalizacji w samej aplikacji: o kliknięciu dowiadujemy się po fakcie, gdy okna już nie widać.
 * Dlatego zdjęcie powstaje, kiedy kursor zbliża się do prawego górnego rogu aktywnego okna.
 */
function watch(): void {
  timer = setTimeout(watch, armed ? 15 : 60)
  if (!enabled()) return
  if (armed && win32.isMinimized(armed)) {
    play(armed, false)
    armed = 0
    quietUntil = Date.now() + 300
    return
  }
  const fg = win32.foreground()
  const c = screen.dipToScreenPoint(screen.getCursorScreenPoint())
  const { x, y, width } = fg.rect
  const near = !fg.own && !fg.desktop && c.y >= y && c.y < y + 48 && c.x < x + width && c.x > x + width - 230
  if (!near) {
    if (armed) quietUntil = Date.now() + 120
    armed = 0
    if (Date.now() > quietUntil) win32.setMinimizeAnimation(true)
    return
  }
  const shot = shots.get(fg.hwnd)
  if (capturing || (armed === fg.hwnd && shot && Date.now() - shot.time < 1500)) return
  capturing = true
  void capture(fg.hwnd).then((image) => {
    capturing = false
    if (!image || win32.isMinimized(fg.hwnd)) return
    remember(fg.hwnd, image)
    if (!load(fg.hwnd)) return
    armed = fg.hwnd
    win32.setMinimizeAnimation(false)
  })
}

export function startGenie(lookup: typeof appOf): void {
  appOf = lookup
  watch()
}

export function stopGenie(): void {
  if (timer) clearTimeout(timer)
  timer = null
  for (const hwnd of [...restoring.keys()]) finished(hwnd)
  win32.setMinimizeAnimation(true)
}
