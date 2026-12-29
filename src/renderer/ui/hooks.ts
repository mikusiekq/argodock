import { useEffect, useRef, useState } from 'react'
import { setGlassDensity } from '../glass/Glass'
import { setLanguage } from '../../shared/i18n'
import type { AppState, Bridge, IconImage, SetupBridge } from '../../shared/types'

declare global {
  interface Window {
    argo: Bridge
    setup: SetupBridge
  }
}

export const argo = window.argo

export function useAppState(): AppState | null {
  const [state, setState] = useState<AppState | null>(null)
  useEffect(() => {
    void argo.getState().then(setState)
    return argo.onState(setState)
  }, [])
  useEffect(() => {
    if (state) document.documentElement.dataset.theme = state.dark ? 'dark' : 'light'
  }, [state?.dark])
  useEffect(() => {
    if (state) document.documentElement.lang = state.language
  }, [state?.language])
  const accent = state?.settings.accent
  useEffect(() => {
    if (accent) document.documentElement.style.setProperty('--accent-user', accent)
  }, [accent])
  // Przed narysowaniem okna, żeby od razu miało właściwy język.
  if (state) setLanguage(state.language)
  if (state) setGlassDensity(state.settings.glassDensity)
  return state
}

// Okno jest większe niż to, co widać. Mysz łapiemy tylko nad elementami z atrybutem data-hit.
let catching = false
let releasedAt = 0
/** Powody, dla których okno łapie mysz w całości. Przeciąganie ma funkcję, która je przerywa. */
const holds = new Set<{ cancel?: () => void }>()

function setCatching(on: boolean): void {
  if (catching === on) return
  catching = on
  argo.interactive(on)
}

const test = (x: number, y: number): void =>
  setCatching(holds.size > 0 || !!document.elementFromPoint(x, y)?.closest('[data-hit]'))

// Instalator korzysta z tych samych elementów, ale nie jest nakładką.
argo?.onCursor(({ x, y, inside, down, catching: actual }) => {
  if (actual !== catching) argo.interactive(catching)
  if (down) releasedAt = 0
  else {
    releasedAt ||= performance.now()
    // Przycisk od dawna jest puszczony, a przeciąganie trwa: zdarzenie zginęło, na przykład przy zmianie okna.
    if (performance.now() - releasedAt > 250) for (const h of [...holds]) h.cancel?.()
  }
  if (inside) {
    // Gdy okno łapie mysz, prawdziwe zdarzenia przychodzą same.
    if (!catching) dispatchEvent(new MouseEvent('mousemove', { clientX: x, clientY: y }))
    test(x, y)
  } else if (!holds.size) {
    document.dispatchEvent(new MouseEvent('mouseleave'))
    setCatching(false)
  }
})

/**
 * Łapie mysz w całym oknie, dopóki nie zostanie wywołana zwrócona funkcja.
 * `cancel` podaje przeciąganie: zostanie wywołane, jeśli zginie zdarzenie puszczenia przycisku.
 */
export function holdMouse(cancel?: () => void): () => void {
  const hold = { cancel }
  holds.add(hold)
  setCatching(true)
  return () => {
    if (holds.delete(hold) && !holds.size) setCatching(false)
  }
}

/** Palec i pióro nie wciskają przycisku myszy, więc ich nie da się w ten sposób sprawdzić. */
export const ifMouse = (e: { pointerType: string }, cancel: () => void): (() => void) | undefined =>
  e.pointerType === 'mouse' ? cancel : undefined

/** Otwarte menu lub panel: łapie mysz i zamyka się po kliknięciu gdziekolwiek poza nim. */
export function usePopup(open: boolean, close: () => void): void {
  useEffect(() => {
    if (!open) return
    const release = holdMouse()
    argo.popup(true)
    const off = argo.onDismiss(close)
    const outside = (e: MouseEvent): void => {
      if (!(e.target as Element).closest('[data-popup]')) close()
    }
    addEventListener('mousedown', outside)
    return () => {
      release()
      argo.popup(false)
      off()
      removeEventListener('mousedown', outside)
    }
  }, [open])
}

const cache = new Map<string, Promise<IconImage | null>>()

export function useIcon(id: string, enabled = true): IconImage | null {
  const [icon, setIcon] = useState<IconImage | null>(null)
  useEffect(() => {
    if (!enabled) return
    let live = true
    let request = cache.get(id)
    if (!request) {
      request = argo.icon(id)
      cache.set(id, request)
      void request.then((r) => r ?? cache.delete(id))
    }
    void request.then((r) => live && setIcon(r))
    return () => {
      live = false
    }
  }, [id, enabled])
  return icon
}

export function useNow(seconds = false): Date {
  const [now, setNow] = useState(() => new Date())
  const shown = useRef(-1)
  useEffect(() => {
    let timer: number
    const tick = (): void => {
      const date = new Date()
      shown.current = date.getMinutes()
      setNow(date)
      const every = seconds ? 1000 : 60_000
      timer = window.setTimeout(tick, every - (Date.now() % every) + 20)
    }
    tick()
    // Po uśpieniu komputera minutnik się spóźnia, więc co kilka sekund sprawdzamy, czy minuta się zgadza.
    const wake = (): void => {
      if (new Date().getMinutes() === shown.current) return
      clearTimeout(timer)
      tick()
    }
    const guard = window.setInterval(wake, 5000)
    return () => {
      clearTimeout(timer)
      clearInterval(guard)
    }
  }, [seconds])
  return now
}
