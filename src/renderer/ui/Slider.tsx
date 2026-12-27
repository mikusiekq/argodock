import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

interface Props {
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  label: string
  children?: ReactNode
}

export function Slider({ value, min, max, onChange, label, children }: Props) {
  // Suwak żyje własną wartością w trakcie przeciągania, żeby stan z systemu go nie cofał.
  const [local, setLocal] = useState(value)
  const dragging = useRef(false)
  useEffect(() => {
    if (!dragging.current) setLocal(value)
  }, [value])
  return (
    <label className="slider" style={{ '--fill': (local - min) / (max - min) } as CSSProperties}>
      {children}
      <input
        type="range" aria-label={label} min={min} max={max} step={(max - min) / 100} value={local}
        onPointerDown={() => (dragging.current = true)}
        onPointerUp={() => (dragging.current = false)}
        onChange={(e) => {
          setLocal(e.target.valueAsNumber)
          onChange(e.target.valueAsNumber)
        }}
      />
    </label>
  )
}
