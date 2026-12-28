/**
 * Minimalizowanie „jak z butelki": zdjęcie okna wpada do ikony w Docku, a przy przywracaniu z niej wychodzi.
 * Animację rysuje okno Docka, tutaj powstaje zdjęcie i pilnowana jest kolejność.
 */
import { screen } from 'electron'
import type { GenieShot, GenieStep } from '../shared/types'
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
/** Do tej chwili trwa animacja, więc nie wolno podmieniać jej zdjęcia. */
let busyUntil = 0
/** Okno, na którym leży nieruchome zdjęcie, bo wciśnięto w nim przycisk minimalizacji. */
let held: { hwnd: number; rect: string; until: number } | null = null
let loaded = ''
let waiting: { hwnd: number; done: () => void } | null = null
let moved: () => void = () => {}

/** Powiadamia paski tytułu, że okno właśnie zniknęło albo wróciło. */
export const onWindowMoved = (cb: () => void): void => void (moved = cb)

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
  // Zdjęcie waży kilkanaście megabajtów. To, które Dock już ma, nie musi płynąć drugi raz.
  const key = [hwnd, shot.time, app, ...Object.values(rect)].join()
  if (key === loaded) return true
  const message: GenieShot = { hwnd, app, ...image, rect: screen.screenToDipRect(null, rect) }
  if (!sendToDock(rect, 'genie-load', message)) return false
  loaded = key
  return true
}

const play = (hwnd: number, step: GenieStep): boolean => {
  const shot = shots.get(hwnd)
  return !!shot && sendToDock(shot.image.rect, 'genie-play', { hwnd, step })
}

/** Czeka, aż zdjęcie naprawdę pojawi się na ekranie. */
function shown(hwnd: number): Promise<void> {
  waiting?.done()
  return new Promise((resolve) => {
    const limit = setTimeout(() => done(), 350)
    const done = (): void => {
      clearTimeout(limit)
      if (waiting?.hwnd === hwnd) waiting = null
      resolve()
    }
    waiting = { hwnd, done }
  })
}
export function ready(hwnd: number): void {
  if (waiting?.hwnd === hwnd) waiting.done()
}

/** Zdjęcie z limitem czasu: zawieszona aplikacja nie może zablokować minimalizowania. */
const capture = (hwnd: number): Promise<win32.WindowShot | null> =>
  Promise.race([win32.captureWindow(hwnd), new Promise<null>((r) => setTimeout(r, 300, null))]).catch(() => null)

function silence(ms: number): void {
  quietUntil = Date.now() + ms
  win32.setMinimizeAnimation(false)
}

export async function minimize(hwnd: number): Promise<void> {
  armed = 0
  held = null
  let animated = false
  if (enabled() && !win32.isMinimized(hwnd)) {
    busyUntil = Date.now() + 1200
    const image = await capture(hwnd)
    if (image) {
      remember(hwnd, image)
      if (load(hwnd) && play(hwnd, 'hold')) {
        animated = true
        silence(1200)
        // Okno znika dopiero wtedy, gdy zdjęcie już na nim leży. Stały czas oczekiwania bywał za krótki i było widać mignięcie.
        await shown(hwnd)
      }
    }
  }
  win32.minimizeWindow(hwnd)
  moved()
  if (animated) play(hwnd, 'minimize')
  busyUntil = animated ? Date.now() + 600 : 0
}

export function activate(hwnd: number): void {
  if (restoring.has(hwnd)) return
  if (enabled() && win32.isMinimized(hwnd) && load(hwnd) && play(hwnd, 'restore')) {
    silence(2000)
    busyUntil = Date.now() + 2000
    // Gdyby Dock nie odpowiedział, okno i tak musi wrócić.
    restoring.set(hwnd, setTimeout(() => finished(hwnd), 1200))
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
  moved()
  void reveal(hwnd)
}

/** Zdejmuje zdjęcie, gdy okno pod spodem już wróciło i zdążyło się narysować. */
async function reveal(hwnd: number): Promise<void> {
  const limit = Date.now() + 900
  while (win32.isMinimized(hwnd) && Date.now() < limit) await new Promise((r) => setTimeout(r, 16))
  moved()
  await new Promise((r) => setTimeout(r, 170))
  play(hwnd, 'release')
  busyUntil = Date.now() + 150
}

const rectOf = (hwnd: number): string => {
  const fg = win32.foreground()
  return fg.hwnd === hwnd ? Object.values(fg.rect).join() : ''
}

function letGo(): void {
  if (held) play(held.hwnd, 'release')
  held = null
}

/**
 * Przycisk minimalizacji w samej aplikacji: o kliknięciu dowiadujemy się po fakcie, gdy okna już nie widać.
 * Dlatego zdjęcie powstaje, kiedy kursor zbliża się do prawego górnego rogu aktywnego okna,
 * a w chwili wciśnięcia przycisku kładzie się na oknie. Gdy okno zniknie, na ekranie nic się nie zmienia.
 */
function watch(): void {
  timer = setTimeout(watch, armed ? 8 : 60)
  if (!enabled()) return
  if (armed && win32.isMinimized(armed)) {
    play(armed, 'minimize')
    moved()
    armed = 0
    held = null
    quietUntil = Date.now() + 300
    busyUntil = Date.now() + 600
    return
  }
  const c = screen.dipToScreenPoint(screen.getCursorScreenPoint())
  const { mouse } = win32.pressed()
  if (held) {
    if (mouse) held.until = Date.now() + 350
    // Przeciąganie okna, zamknięcie albo rezygnacja z kliknięcia: zdjęcie nie może zostać na ekranie.
    if (Date.now() > held.until || !win32.isShown(held.hwnd) || (!win32.isMinimized(held.hwnd) && rectOf(held.hwnd) !== held.rect)) letGo()
    return
  }
  if (Date.now() < busyUntil) return
  const fg = win32.foreground()
  const { x, y, width } = fg.rect
  const near = !fg.own && !fg.desktop && c.y >= y && c.y < y + 48 && c.x < x + width && c.x > x + width - 230
  if (!near) {
    if (armed) quietUntil = Date.now() + 120
    armed = 0
    if (Date.now() > quietUntil) win32.setMinimizeAnimation(true)
    return
  }
  if (mouse) {
    if (armed === fg.hwnd && win32.onMinimizeButton(fg.hwnd, c.x, c.y) && play(fg.hwnd, 'hold')) {
      held = { hwnd: fg.hwnd, rect: Object.values(fg.rect).join(), until: Date.now() + 350 }
    }
    return
  }
  const shot = shots.get(fg.hwnd)
  if (capturing || (armed === fg.hwnd && shot && Date.now() - shot.time < 1500)) return
  capturing = true
  void capture(fg.hwnd).then((image) => {
    capturing = false
    if (!image || held || Date.now() < busyUntil || win32.isMinimized(fg.hwnd)) return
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
  letGo()
  for (const hwnd of [...restoring.keys()]) finished(hwnd)
  win32.setMinimizeAnimation(true)
}
