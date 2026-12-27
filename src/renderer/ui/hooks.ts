import { useEffect, useRef, useState } from 'react'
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
  return state
}

// Okno jest większe niż to, co widać. Mysz łapiemy tylko nad elementami z atrybutem data-hit.
let catching = false
let held = 0

function setCatching(on: boolean): void {
  if (catching === on) return
  catching = on
  argo.interactive(on)
}

function test(x: number, y: number): void {
  setCatching(held > 0 || !!document.elementFromPoint(x, y)?.closest('[data-hit]'))
}

addEventListener('mousemove', (e) => test(e.clientX, e.clientY))
document.addEventListener('mouseleave', () => held === 0 && setCatching(false))

/** Łapie mysz w całym oknie, dopóki nie zostanie wywołana zwrócona funkcja. */
export function holdMouse(): () => void {
  held++
  setCatching(true)
  let released = false
  return () => {
    if (released) return
    released = true
    held--
    if (held === 0) setCatching(false)
  }
}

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

export function useNow(): Date {
  const [now, setNow] = useState(() => new Date())
  const shown = useRef(-1)
  useEffect(() => {
    let timer: number
    const tick = (): void => {
      const date = new Date()
      shown.current = date.getMinutes()
      setNow(date)
      timer = window.setTimeout(tick, 60_000 - (Date.now() % 60_000) + 20)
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
  }, [])
  return now
}
