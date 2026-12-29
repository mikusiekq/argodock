import { t } from '../../shared/i18n'
import { useEffect, useRef, useState } from 'react'
import { BAR_HEIGHT, type AppState, type DesktopItem, type DesktopState } from '../../shared/types'
import { FolderArt, ProgramIcon } from '../ui/AppIcon'
import { argo, holdMouse, ifMouse, useIcon, usePopup } from '../ui/hooks'
import { GlassMenu, type MenuEntry } from '../ui/Menu'

const CELL_W = 104
const CELL_H = 108
const TOP = BAR_HEIGHT + 12
const SIDE = 10

interface Spot {
  x: number
  y: number
}

/** Układa od górnego rogu w dół, potem kolejna kolumna. Domyślnie od prawej, jak macOS. */
function layout(items: DesktopItem[], state: DesktopState, width: number, height: number, scale: number, side: 'left' | 'right'): Map<string, Spot> {
  const cellW = CELL_W * scale
  const cellH = CELL_H * scale
  const spots = new Map<string, Spot>()
  const rows = Math.max(1, Math.floor((height - TOP - 100) / cellH))
  const taken: Spot[] = []
  for (const { path } of items) {
    const p = state.places[path]
    if (p.x === undefined || p.y === undefined) continue
    const spot = { x: Math.max(0, Math.min(width - cellW, p.x)), y: Math.max(TOP, Math.min(height - cellH, p.y)) }
    spots.set(path, spot)
    taken.push(spot)
  }
  // Przy bardzo wielu plikach kolumny zachodzą na siebie, zamiast uciekać poza ekran.
  const columns = Math.ceil(items.length / rows)
  const stepX = Math.min(cellW, (width - SIDE * 2 - cellW) / Math.max(1, columns - 1))
  let slot = 0
  for (const { path } of items) {
    if (spots.has(path)) continue
    let spot: Spot
    do {
      const column = stepX * Math.floor(slot / rows)
      spot = { x: side === 'left' ? SIDE + column : width - SIDE - cellW - column, y: TOP + (slot % rows) * cellH }
      slot++
    } while (taken.some((t) => Math.abs(t.x - spot.x) < stepX * 0.7 && Math.abs(t.y - spot.y) < cellH * 0.7))
    spots.set(path, spot)
  }
  return spots
}

export function Desktop({ state }: { state: AppState }) {
  const [desktop, setDesktop] = useState<(DesktopState & { displayId: number }) | null>(null)
  const [selected, setSelected] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ path: string; x: number; y: number } | null>(null)
  const [held, setHeld] = useState<{ path: string; x: number; y: number } | null>(null)
  const [size, setSize] = useState({ width: innerWidth, height: innerHeight })
  const dragging = useRef(false)

  useEffect(() => argo.onDesktop(setDesktop), [])
  useEffect(() => {
    const resize = (): void => setSize({ width: innerWidth, height: innerHeight })
    addEventListener('resize', resize)
    return () => removeEventListener('resize', resize)
  }, [])
  usePopup(selected !== null || menu !== null, () => {
    if (dragging.current) return
    setSelected(null)
    setMenu(null)
  })

  if (!desktop) return null
  const scale = state.settings.desktopIconSize / 70
  const items = desktop.items.filter((i) => desktop.places[i.path]?.display === desktop.displayId)
  const spots = layout(items, desktop, size.width, size.height, scale, state.settings.desktopSide)

  const startDrag = (item: DesktopItem, e: React.PointerEvent): void => {
    setMenu(null)
    setSelected(item.path)
    if (e.button !== 0) return
    const release = holdMouse(ifMouse(e, () => {
      last = null
      end()
    }))
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    const from = spots.get(item.path)!
    const dx = e.clientX - from.x
    const dy = e.clientY - from.y
    let last: Spot | null = null
    const move = (m: PointerEvent): void => {
      // Ruch bez wciśniętego przycisku to zdarzenie przekazane spoza okna, a nie część przeciągania.
      if (!(m.buttons & 1)) return
      if (!last && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return
      dragging.current = true
      last = { x: m.clientX - dx, y: m.clientY - dy }
      setHeld({ path: item.path, ...last })
    }
    const end = (): void => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', end)
      removeEventListener('pointercancel', end)
      release()
      dragging.current = false
      if (last) argo.act({ type: 'desktopPlace', path: item.path, ...last })
      // Główny proces odsyła nowe położenie po chwili; do tego czasu ikona zostaje tam, gdzie ją puszczono.
      setTimeout(() => setHeld(null), 120)
    }
    addEventListener('pointermove', move)
    addEventListener('pointerup', end)
    addEventListener('pointercancel', end)
  }

  const entries = (path: string): MenuEntry[] => {
    const item = items.find((i) => i.path === path)
    return [
      { label: t('Otwórz', 'Open'), icon: 'expand', run: () => argo.act({ type: 'desktopOpen', path }) },
      { label: t('Pokaż w Eksploratorze', 'Show in File Explorer'), icon: 'folder', run: () => argo.act({ type: 'desktopReveal', path }) },
      ...(item?.kind === 'app' ? [{ label: t('Dodaj do Docka', 'Add to Dock'), icon: 'plus' as const, run: () => argo.act({ type: 'addPaths', paths: [path], index: 999 }) }] : []),
      '-',
      ...(desktop.displays > 1 ? [{ label: t('Przenieś na drugi monitor', 'Move to Next Display'), icon: 'desktop' as const, run: () => argo.act({ type: 'desktopNextDisplay', path }) }] : []),
      { label: t('Uporządkuj wszystkie ikony', 'Clean Up All Icons'), icon: 'select', run: () => argo.act({ type: 'desktopArrange' }) },
      '-',
      { label: t('Przenieś do Kosza', 'Move to Trash'), icon: 'trash', run: () => argo.act({ type: 'trashFiles', paths: [path] }) }
    ]
  }

  return (
    <>
      {items.map((item) => {
        const moving = held?.path === item.path
        const spot = moving ? held : spots.get(item.path)!
        return (
          <button
            key={item.path}
            className={`desk-item${selected === item.path ? ' selected' : ''}${moving ? ' moving' : ''}`}
            style={{ zoom: scale, translate: `${spot.x / scale}px ${spot.y / scale}px`, width: CELL_W, height: CELL_H }}
            title={item.name}
            data-hit
            data-popup
            onPointerDown={(e) => startDrag(item, e)}
            onDragStart={(e) => e.preventDefault()}
            onDoubleClick={() => argo.act({ type: 'desktopOpen', path: item.path })}
            onContextMenu={(e) => setMenu({ path: item.path, x: e.clientX, y: e.clientY })}
          >
            <span className="desk-icon"><ItemIcon item={item} /></span>
            <span className="desk-name"><span>{item.name}</span></span>
          </button>
        )
      })}
      {menu && (
        <GlassMenu
          key={menu.path}
          dark={state.dark}
          entries={entries(menu.path)}
          close={() => { setMenu(null); setSelected(null) }}
          className="from-top"
          style={{ left: Math.min(menu.x, size.width - 280), top: Math.min(menu.y, size.height - 270) }}
        />
      )}
    </>
  )
}

function ItemIcon({ item }: { item: DesktopItem }) {
  if (item.kind === 'folder') return <FolderArt />
  if (item.kind === 'app') return <ProgramIcon id={item.icon} />
  return <FileIcon item={item} />
}

function FileIcon({ item }: { item: DesktopItem }) {
  const icon = useIcon(item.icon)
  if (item.kind === 'image' && icon?.fullBleed) return <img className="desk-photo" src={icon.url} alt="" draggable={false} />
  const extension = /\.([^.]{1,5})$/.exec(item.name)?.[1]
  return (
    <span className="desk-page">
      {icon && <img src={icon.url} alt="" draggable={false} />}
      {extension && <b>{extension.toLowerCase()}</b>}
    </span>
  )
}
