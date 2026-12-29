import { t } from '../../shared/i18n'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { DOCK_GAP, DOWNLOADS, FINDER, LAUNCHER, TRASH, type AppState, type DockApp } from '../../shared/types'
import { Glass, material, useGlassRenderer } from '../glass/Glass'
import { AppIcon } from '../ui/AppIcon'
import { argo, holdMouse, ifMouse, usePopup } from '../ui/hooks'
import { GlassMenu, type MenuEntry } from '../ui/Menu'
import { Genie } from './Genie'
import { Launcher } from './Launcher'

interface Item extends DockApp {
  kind: 'app' | 'separator'
  pinned: boolean
}

/** Stan animacji elementu. Żyje poza Reactem, bo zmienia się co klatkę. */
interface Motion {
  el: HTMLElement | null
  grow: number
  target: number
  shift: number
  rest: number
  left: number
  width: number
}

const FIXED = new Set([FINDER, LAUNCHER, DOWNLOADS, TRASH])
const separator = (id: string): Item => ({ id, name: '', kind: 'separator', pinned: false })

function buildItems(state: AppState, order: string[] | null, launching: DockApp[]): Item[] {
  const pins = order
    ? [...state.pinned].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
    : state.pinned
  const loose = [...state.running, ...launching.filter((l) => !state.running.some((r) => r.id === l.id))]
  const { dockRunning, dockDownloads, dockTrash } = state.settings
  const extra = !dockRunning ? [] : loose.filter((r) => r.id !== FINDER && !state.pinned.some((p) => p.id === r.id))
  const app = (a: DockApp, pinned: boolean): Item => ({ ...a, kind: 'app', pinned })
  return [
    app({ id: FINDER, name: 'Finder' }, false),
    app({ id: LAUNCHER, name: t('Aplikacje', 'Apps') }, false),
    ...pins.map((p) => app(p, true)),
    ...(extra.length ? [separator('sep-running'), ...extra.map((r) => app(r, false))] : []),
    ...(dockDownloads || dockTrash ? [separator('sep-end')] : []),
    ...(dockDownloads ? [app({ id: DOWNLOADS, name: t('Pobrane', 'Downloads') }, false)] : []),
    ...(dockTrash ? [app({ id: TRASH, name: t('Kosz', 'Trash') }, false)] : [])
  ]
}

/** Dokłada elementy, które właśnie zniknęły, żeby mogły się zwinąć zamiast wyskoczyć z Docka. */
function withLeaving(previous: Item[], next: Item[]): Item[] {
  const result = [...next]
  previous.forEach((item, i) => {
    if (next.some((n) => n.id === item.id)) return
    const before = previous.slice(0, i).reverse().find((p) => result.some((r) => r.id === p.id))
    result.splice(before ? result.findIndex((r) => r.id === before.id) + 1 : 0, 0, item)
  })
  return result
}

interface Drag {
  id: string
  startX: number
  startY: number
  moved: boolean
  out: boolean
  order: string[] | null
}

export function Dock({ state }: { state: AppState }) {
  const { settings } = state
  const renderer = useGlassRenderer()
  const [order, setOrder] = useState<string[] | null>(null)
  /** Uruchamiane aplikacje spoza Docka: ich ikona skacze, zanim pojawi się okno. */
  const [launching, setLaunching] = useState<DockApp[]>([])
  const items = useMemo(() => buildItems(state, order, launching), [state.pinned, state.running, state.settings, order, launching])
  const [shown, setShown] = useState(items)
  const [hovered, setHovered] = useState<string | null>(null)
  const [menu, setMenu] = useState<{ id: string; x: number } | null>(null)
  const [launcher, setLauncher] = useState(false)
  const [bouncing, setBouncing] = useState<Set<string>>(new Set())
  const [dragging, setDragging] = useState<{ id: string; out: boolean } | null>(null)
  const [viewport, setViewport] = useState(innerWidth)

  const pill = useRef<HTMLDivElement>(null)
  const label = useRef<HTMLDivElement>(null)
  const hint = useRef<HTMLDivElement>(null)
  const motions = useRef(new Map<string, Motion>())
  const pointer = useRef({ x: 0, y: 0, inside: false })
  const drag = useRef<Drag | null>(null)
  const receiving = useRef(false)
  const loop = useRef({ frame: 0, last: 0, hover: 0, hide: 0, hideAt: 0, order: '', pill: { left: 0, right: 0, top: innerHeight } })

  const [covered, setCovered] = useState(false)
  useEffect(() => argo.onCovered(setCovered), [])
  const hides = settings.hideDock === 'always' || (settings.hideDock === 'apps' && covered)

  // Ikony maleją, gdy Dock nie mieści się na szerokość monitora.
  const count = items.filter((i) => i.kind === 'app').length
  const separators = items.length - count
  const size = Math.min(settings.iconSize, (viewport * 0.94) / (count * 1.12 + separators * 0.34 + 0.3))
  const max = settings.magnify ? Math.max(size, Math.min(settings.magnifiedSize, size * 2.4)) : size
  const padTop = size * 0.13
  const padBottom = size * 0.2
  const height = size + padTop + padBottom

  useEffect(() => {
    const merged = withLeaving(shown, items)
    setShown(merged)
    if (merged.length === items.length) return
    const timer = setTimeout(() => setShown(items), 380)
    return () => clearTimeout(timer)
  }, [items])

  useEffect(() => {
    const resize = (): void => setViewport(innerWidth)
    addEventListener('resize', resize)
    return () => removeEventListener('resize', resize)
  }, [])

  useEffect(() => argo.onSummon(() => setLauncher((v) => !v)), [])
  const pinnedKey = state.pinned.map((p) => p.id).join('|')
  useEffect(() => setOrder(null), [pinnedKey])
  useEffect(() => {
    for (const id of motions.current.keys()) if (!shown.some((i) => i.id === id)) motions.current.delete(id)
  }, [shown])

  // Skacząca ikona uspokaja się, gdy aplikacja pokaże okno.
  useEffect(() => {
    setBouncing((b) => {
      const next = new Set([...b].filter((id) => !state.running.some((r) => r.id === id)))
      return next.size === b.size ? b : next
    })
    setLaunching((l) => (l.some((a) => state.running.some((r) => r.id === a.id)) ? l.filter((a) => !state.running.some((r) => r.id === a.id)) : l))
  }, [state.running])

  const step = (time: number): void => {
    const l = loop.current
    l.frame = 0
    const dt = Math.min(48, time - (l.last || time - 16))
    l.last = time
    const ease = (rate: number): number => 1 - Math.exp(-dt / rate)
    let busy = false
    const approach = (from: number, to: number, rate: number, epsilon: number): number => {
      const next = from + (to - from) * ease(rate)
      if (Math.abs(to - next) < epsilon) return to
      busy = true
      return next
    }

    const p = pointer.current
    const d = drag.current
    const engaged = receiving.current || p.inside || !!menu || launcher || !!d?.moved
    // Autoukrywanie: krótka zwłoka, żeby Dock nie uciekał przy minięciu krawędzi.
    if (engaged || !hides) l.hideAt = 0
    else if (!l.hideAt) l.hideAt = time + 350
    const hideTarget = hides && l.hideAt && time >= l.hideAt ? 1 : 0
    if (l.hideAt && time < l.hideAt) busy = true
    l.hide = approach(l.hide, hideTarget, 70, 0.002)
    l.hover = approach(l.hover, p.inside && !menu && !d?.moved && !launcher ? 1 : 0, 55, 0.002)

    const list = shown.flatMap((item) => {
      const m = motions.current.get(item.id)
      return m?.el ? [{ item, m }] : []
    })
    const gap = size * 0.12
    const base = (item: Item): number => (item.kind === 'separator' ? size * 0.34 : size + gap)

    let total = 0
    for (const { item, m } of list) {
      m.target = items.some((i) => i.id === item.id) && !(d?.moved && d.out && d.id === item.id) ? 1 : 0
      m.grow = approach(m.grow, m.target, 60, 0.004)
      m.width = base(item) * m.grow
      total += m.width
    }
    const start = innerWidth / 2 - total / 2
    const orderKey = shown.map((i) => i.id).join('|')
    const reordered = orderKey !== l.order
    l.order = orderKey
    let x = start
    for (const { m } of list) {
      // Po zmianie kolejności ikona startuje z poprzedniego miejsca i dojeżdża do nowego.
      if (reordered && m.rest) m.shift += m.rest - x
      m.shift = approach(m.shift, 0, 70, 0.3)
      m.rest = x
      x += m.width
    }

    // Powiększenie liczone od pozycji spoczynkowych, dlatego punkt pod kursorem stoi w miejscu.
    const reach = size * 2.7
    const cursor = Math.max(start, Math.min(start + total, p.x))
    const extras = list.map(({ item, m }) => {
      if (item.kind === 'separator') return 0
      const distance = Math.abs(m.rest + m.width / 2 - p.x)
      const near = distance < reach ? Math.cos((distance / reach) * (Math.PI / 2)) ** 2 : 0
      return (max - size) * near * l.hover * m.grow
    })
    let anchor = 0
    list.forEach(({ m }, i) => {
      if (m.width > 0) anchor += extras[i] * Math.max(0, Math.min(1, (cursor - m.rest) / m.width))
    })

    const drop = l.hide * (max + 60)
    const bottom = innerHeight - DOCK_GAP + drop
    let before = 0
    let over: string | null = null
    list.forEach(({ item, m }, i) => {
      const left = m.rest + before - anchor + m.shift
      const width = m.width + extras[i]
      before += extras[i]
      m.left = left
      const inner = item.kind === 'separator' ? 1 : (size + extras[i] / Math.max(m.grow, 0.01)) * m.grow
      if (p.inside && item.kind === 'app' && p.x >= left && p.x < left + width) over = item.id
      const el = m.el!
      if (item.kind === 'separator') {
        el.style.transform = `translate(${left + width / 2}px, ${bottom - height * 0.8}px) scaleY(${m.grow})`
        el.style.height = `${height * 0.6}px`
      } else if (d?.moved && d.id === item.id) {
        const held = size * 1.12
        el.style.transform = `translate(${p.x - held / 2}px, ${p.y - held / 2}px) scale(${held / max})`
      } else {
        el.style.transform = `translate(${left + (width - inner) / 2}px, ${bottom - padBottom - inner}px) scale(${inner / max})`
      }
      el.style.setProperty('--unscale', String(max / Math.max(inner, 1)))
      el.style.opacity = d?.id === item.id ? '1' : String(Math.min(1, m.grow * 1.4))
    })

    const pad = size * 0.09
    const left = start - pad - anchor
    const width = total + before + pad * 2
    l.pill = { left, right: left + width, top: bottom - height }
    const box = pill.current
    if (box) {
      box.style.transform = `translate(${left}px, ${bottom - height}px)`
      box.style.width = `${width}px`
      box.style.height = `${height}px`
    }

    if (label.current && hovered) {
      const index = list.findIndex(({ item }) => item.id === hovered)
      if (index >= 0) {
        const { m } = list[index]
        const center = m.left + (m.width + extras[index]) / 2
        const w = label.current.offsetWidth
        const clamped = Math.max(6, Math.min(innerWidth - w - 6, center - w / 2))
        label.current.style.transform = `translate(${clamped}px, ${bottom - padBottom - size - extras[index] - 40}px)`
      }
    }
    if (hint.current) hint.current.style.transform = `translate(${p.x}px, ${p.y - size}px) translate(-50%, -100%)`
    if (over !== hovered) setHovered(over)
    renderer?.invalidate()
    if (busy) wake()
  }

  const latest = useRef(step)
  latest.current = step
  const wake = (): void => {
    const l = loop.current
    if (l.frame) return
    l.frame = requestAnimationFrame((t) => latest.current(t))
  }
  useLayoutEffect(() => {
    loop.current.last = 0
    wake()
  })

  /** Czy kursor jest nad Dockiem, z zapasem na ikony wystające ponad szkło. */
  const track = (x: number, y: number): void => {
    const { pill: r, hide, hover } = loop.current
    const rise = hover > 0.1 ? max - size : 0
    const onDock = hide < 0.5 && x >= r.left && x <= r.right && y >= r.top - rise
    const onEdge = hides && y >= innerHeight - 3
    pointer.current = { x, y, inside: onDock || onEdge }
    if (!loop.current.frame) loop.current.last = 0
    wake()
  }

  useEffect(() => {
    const move = (e: MouseEvent): void => {
      const d = drag.current
      // Ruch bez wciśniętego przycisku to zdarzenie przekazane spoza okna, a nie część przeciągania.
      if (d && !(e.buttons & 1)) return
      if (d) moveDrag(d, e)
      track(e.clientX, e.clientY)
    }
    const leave = (): void => {
      if (drag.current) return
      pointer.current.inside = false
      wake()
    }
    addEventListener('mousemove', move)
    document.addEventListener('mouseleave', leave)
    return () => {
      removeEventListener('mousemove', move)
      document.removeEventListener('mouseleave', leave)
    }
  })

  // -------------------------------------------------------------- przeciąganie ikon

  function moveDrag(d: Drag, e: MouseEvent): void {
    if (!d.moved) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 6) return
      d.moved = true
      setHovered(null)
    }
    d.out = e.clientY < loop.current.pill.top - size * 1.1
    setDragging((s) => (s?.id === d.id && s.out === d.out ? s : { id: d.id, out: d.out }))
    if (d.out) return
    const pins = items.filter((i) => i.pinned).map((i) => i.id)
    const others = pins.filter((id) => id !== d.id)
    const index = others.filter((id) => {
      const m = motions.current.get(id)!
      return m.rest + m.width / 2 < e.clientX
    }).length
    others.splice(index, 0, d.id)
    if (others.join() === pins.join()) return
    d.order = others
    setOrder(others)
  }

  const suppressClick = useRef(false)
  const beginDrag = (item: Item, e: React.PointerEvent): void => {
    suppressClick.current = false
    if (e.button !== 0 || !item.pinned) return
    const release = holdMouse(ifMouse(e, () => end(true)))
    const d: Drag = { id: item.id, startX: e.clientX, startY: e.clientY, moved: false, out: false, order: null }
    drag.current = d
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    const done = (): void => end(false)
    const end = (lost: boolean): void => {
      target.removeEventListener('pointerup', done)
      target.removeEventListener('pointercancel', done)
      release()
      drag.current = null
      setDragging(null)
      wake()
      if (lost) return setOrder(null)
      if (!d.moved) return
      suppressClick.current = true
      if (d.out) argo.act({ type: 'unpin', id: d.id })
      else {
        // Ikona wraca na miejsce z punktu, w którym została puszczona.
        const m = motions.current.get(d.id)
        if (m) m.shift = pointer.current.x - (m.rest + m.width / 2)
        if (d.order) argo.act({ type: 'reorder', ids: d.order })
      }
      wake()
    }
    target.addEventListener('pointerup', done)
    target.addEventListener('pointercancel', done)
  }

  // -------------------------------------------------------------- upuszczanie plików

  const onDragOver = (e: React.DragEvent): void => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    track(e.clientX, e.clientY)
  }
  const onDrop = (e: React.DragEvent): void => {
    e.preventDefault()
    const paths = [...e.dataTransfer.files].map((f) => argo.pathForFile(f)).filter(Boolean)
    if (!paths.length) return
    if (hovered === TRASH) return argo.act({ type: 'trashFiles', paths })
    const programs = paths.filter((p) => /\.(exe|lnk)$/i.test(p))
    const index = items.filter((i) => {
      const m = motions.current.get(i.id)
      return i.pinned && m && m.rest + m.width / 2 < e.clientX
    }).length
    if (programs.length) argo.act({ type: 'addPaths', paths: programs, index })
  }

  /** Ikona przeciągnięta z panelu aplikacji. */
  const dropApp = (app: DockApp, x: number, y: number): boolean => {
    const r = loop.current.pill
    if (y < r.top - 20 || x < r.left || x > r.right) return false
    const index = items.filter((i) => {
      const m = motions.current.get(i.id)
      return i.pinned && m && m.rest + m.width / 2 < x
    }).length
    argo.act({ type: 'pin', app, index })
    return true
  }

  // -------------------------------------------------------------- menu i klikanie

  const closeMenu = (): void => setMenu(null)
  usePopup(menu !== null, closeMenu)

  const click = (item: Item): void => {
    if (suppressClick.current) {
      suppressClick.current = false
      return
    }
    if (item.id === LAUNCHER) return setLauncher((v) => !v)
    open(item)
  }

  const open = (app: DockApp): void => {
    argo.act({ type: 'open', id: app.id })
    if (FIXED.has(app.id) || state.running.some((r) => r.id === app.id)) return
    setLaunching((l) => [...l.filter((a) => a.id !== app.id), app])
    setBouncing((b) => new Set(b).add(app.id))
    setTimeout(() => {
      setLaunching((l) => l.filter((a) => a.id !== app.id))
      setBouncing((b) => {
        const next = new Set(b)
        next.delete(app.id)
        return next
      })
    }, 5600)
  }

  /** Miejsce ikony, do której wpada minimalizowane okno. */
  const iconSpot = (id: string): { x: number; y: number; width: number } => {
    const m = motions.current.get(id)
    const y = innerHeight - DOCK_GAP - padBottom - size * 0.55
    return m?.el ? { x: m.left + m.width / 2, y, width: size * 0.7 } : { x: innerWidth / 2, y, width: size * 0.7 }
  }

  const openMenu = (id: string, x: number): void => {
    setHovered(null)
    setMenu({ id, x })
  }

  const entriesFor = (id: string): MenuEntry[] => {
    if (id.startsWith('sep') || id === 'dock') {
      const set = (patch: Partial<AppState['settings']>) => (): void => argo.act({ type: 'settings', patch })
      return [
        { label: t('Dodaj aplikację z listy…', 'Add App from List…'), icon: 'plus', run: () => setLauncher(true) },
        { label: t('Dodaj plik programu…', 'Add Program File…'), icon: 'folder', run: () => argo.act({ type: 'pickApp' }) },
        '-',
        { label: t('Powiększanie ikon', 'Magnification'), checked: settings.magnify, run: set({ magnify: !settings.magnify }) },
        { label: t('Ukrywaj w aplikacjach', 'Hide in Apps'), checked: settings.hideDock !== 'never', run: set({ hideDock: settings.hideDock === 'never' ? 'apps' : 'never' }) },
        '-',
        { label: t('Ustawienia ArgoDock…', 'ArgoDock Settings…'), icon: 'sliders', run: () => argo.act({ type: 'openSettings' }) }
      ]
    }
    if (id === TRASH) {
      return [
        { label: t('Otwórz', 'Open'), icon: 'folder', run: () => argo.act({ type: 'open', id }) },
        '-',
        { label: t('Opróżnij Kosz…', 'Empty Trash…'), icon: 'trash', disabled: !state.trashFull, run: () => argo.act({ type: 'emptyTrash' }) }
      ]
    }
    if (id === LAUNCHER) return [{ label: t('Pokaż aplikacje', 'Show Apps'), icon: 'search', run: () => setLauncher(true) }]
    if (id === DOWNLOADS) return [{ label: t('Otwórz Pobrane', 'Open Downloads'), icon: 'folder', run: () => argo.act({ type: 'open', id }) }]
    const running = state.running.find((r) => r.id === id)
    const item = items.find((i) => i.id === id)
    const list: MenuEntry[] = (running?.windows ?? []).slice(0, 10).map((w) => ({
      label: w.title, icon: w.minimized ? 'minimize' : 'window', run: () => argo.act({ type: 'focusWindow', hwnd: w.hwnd })
    }))
    if (list.length) list.push('-')
    list.push({ label: running ? t('Nowe okno', 'New Window') : t('Otwórz', 'Open'), icon: 'windowPlus', run: () => argo.act({ type: 'newWindow', id }) })
    if (id !== FINDER && item) {
      list.push(
        item.pinned
          ? { label: t('Usuń z Docka', 'Remove from Dock'), icon: 'close', run: () => argo.act({ type: 'unpin', id }) }
          : { label: t('Zachowaj w Docku', 'Keep in Dock'), icon: 'plus', run: () => argo.act({ type: 'pin', app: item }) }
      )
    }
    if (running) list.push('-', { label: t('Zakończ', 'Quit'), icon: 'power', run: () => argo.act({ type: 'quitApp', id }) })
    return list
  }

  const labelText = dragging?.out ? null : items.find((i) => i.id === hovered)?.name
  const dockGlass = { ...material('dock', state.dark), radius: size * 0.44, edge: size * 0.36, bend: size * 0.6 }

  return (
    <div className="dock" onDragOver={onDragOver} onDrop={onDrop}>
      <Genie duration={{ slow: 850, normal: 520, fast: 280 }[settings.animationSpeed]} target={iconSpot} busy={(on) => { receiving.current = on; loop.current.last = 0; wake() }} />
      <Glass
        glass={dockGlass} ref={pill} className="dock-pill" data-hit
        onContextMenu={(e) => openMenu('dock', e.clientX)}
      />
      {shown.map((item) => {
        const attach = (el: HTMLElement | null): void => {
          let m = motions.current.get(item.id)
          if (!m) {
            m = { el, grow: 0, target: 1, shift: 0, rest: 0, left: 0, width: 0 }
            motions.current.set(item.id, m)
          }
          m.el = el
        }
        if (item.kind === 'separator') return <div key={item.id} ref={attach} className="dock-separator" />
        const running = state.running.find((r) => r.id === item.id)
        return (
          <button
            key={item.id}
            ref={attach}
            aria-label={running ? t(`${item.name}, uruchomiona`, `${item.name}, running`) : item.name}
            className={`dock-item${dragging?.id === item.id ? ' dragging' : ''}`}
            style={{ width: max, height: max }}
            data-hit
            onPointerDown={(e) => beginDrag(item, e)}
            onClick={() => click(item)}
            onContextMenu={() => openMenu(item.id, (motions.current.get(item.id)?.left ?? 0) + size / 2)}
          >
            <span className={settings.dockBounce && bouncing.has(item.id) ? 'icon bounce' : 'icon'}>
              <AppIcon id={item.id} trashFull={state.trashFull} />
            </span>
            {running && settings.dockDots && <i className="dot" style={{ '--drop': `${padBottom * 0.66}px` } as React.CSSProperties} />}
          </button>
        )
      })}
      {labelText && settings.dockLabels && !menu && !launcher && !dragging && (
        <Glass glass={material('label', state.dark)} ref={label} className="dock-label">{labelText}</Glass>
      )}
      {dragging?.out && (
        <div ref={hint} className="remove-hint">{t('Usuń', 'Remove')}</div>
      )}
      {menu && (
        <GlassMenu
          key={menu.id}
          dark={state.dark}
          entries={entriesFor(menu.id)}
          close={closeMenu}
          className="from-bottom"
          style={{ left: Math.max(8, Math.min(innerWidth - 270, menu.x - 120)), bottom: height + DOCK_GAP + 10 }}
        />
      )}
      {launcher && <Launcher state={state} close={() => setLauncher(false)} launch={open} drop={dropApp} />}
    </div>
  )
}
