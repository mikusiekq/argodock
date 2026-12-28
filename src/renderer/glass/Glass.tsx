import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { GlassRenderer, type GlassStyle } from './renderer'

const Context = createContext<GlassRenderer | null>(null)
export const useGlassRenderer = (): GlassRenderer | null => useContext(Context)

export function GlassStage({ children }: { children: ReactNode }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [renderer, setRenderer] = useState<GlassRenderer | null>(null)
  useEffect(() => setRenderer(new GlassRenderer(canvas.current!)), [])
  return (
    <>
      <canvas ref={canvas} className="glass-canvas" />
      {renderer && <Context value={renderer}>{children}</Context>}
    </>
  )
}

let density = 0.5
/** Krycie szkła z ustawień. Wołane przed rysowaniem, więc wszystkie tafle w oknie dostają tę samą wartość. */
export const setGlassDensity = (value: number): void => void (density = value)

export function material(kind: Kind, dark: boolean): GlassStyle {
  const glass = base(kind, dark)
  const [r, g, b, a] = glass.tint
  return { ...glass, tint: [r, g, b, density <= 0.5 ? a * density * 2 : a + (0.96 - a) * (density - 0.5) * 2] }
}

type Kind = 'bar' | 'dock' | 'menu' | 'label'

/** Tafle dla kolejnych rodzajów powierzchni. Większa powierzchnia znaczy grubsze, mniej przejrzyste szkło. */
function base(kind: Kind, dark: boolean): GlassStyle {
  switch (kind) {
    case 'bar':
      return { radius: 0, bleed: 30, blur: 9, edge: 9, bend: 10, rim: 0.28, tint: dark ? [0.05, 0.05, 0.07, 0.2] : [1, 1, 1, 0.16] }
    case 'dock':
      return { radius: 26, blur: 7, edge: 20, bend: 34, rim: 1, tint: dark ? [0.09, 0.09, 0.12, 0.3] : [1, 1, 1, 0.24] }
    case 'menu':
      return { radius: 16, blur: 22, edge: 16, bend: 24, rim: 0.7, tint: dark ? [0.11, 0.11, 0.13, 0.66] : [0.97, 0.97, 0.985, 0.7] }
    case 'label':
      return { radius: 14, blur: 14, edge: 9, bend: 12, rim: 0.8, tint: dark ? [0.11, 0.11, 0.13, 0.58] : [0.97, 0.97, 0.985, 0.62] }
  }
}

type Props = HTMLAttributes<HTMLDivElement> & { glass: GlassStyle; ref?: Ref<HTMLDivElement> }

export function Glass({ glass, ref, style, ...rest }: Props) {
  const own = useRef<HTMLDivElement>(null)
  const renderer = useGlassRenderer()
  const live = useRef({ ...glass })
  Object.assign(live.current, glass)
  useLayoutEffect(() => renderer?.add(own.current!, live.current), [renderer])
  // Odświeżamy tylko przy zmianie szkła. Zmianę rozmiaru zgłasza ResizeObserver w rendererze.
  useLayoutEffect(() => renderer?.invalidate(), [renderer, JSON.stringify(glass)])
  return (
    <div
      {...rest}
      ref={(node) => {
        own.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      }}
      style={{ borderRadius: glass.radius, ...style }}
    />
  )
}
