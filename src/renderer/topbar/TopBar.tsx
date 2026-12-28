import { useEffect, useRef, useState, type ReactNode } from 'react'
import { FINDER, type AppState, type Folder, type SystemCommand } from '../../shared/types'
import { Glass, material, useGlassRenderer } from '../glass/Glass'
import { argo, useNow, usePopup } from '../ui/hooks'
import { MenuList, type MenuEntry } from '../ui/Menu'
import { AppleLogo, Battery, Speaker, Symbol, Wifi } from '../ui/symbols'
import { Banners } from './Notifications'
import { CalendarPanel, ControlCenter, VolumeHud } from './panels'

const CTRL = 0x11
const SHIFT = 0x10
const key = (letter: string): number => letter.charCodeAt(0)
const press = (...codes: number[]) => (): void => argo.act({ type: 'keys', codes })
const system = (command: SystemCommand) => (): void => argo.act({ type: 'system', command })
const folder = (name: Folder) => (): void => argo.act({ type: 'folder', folder: name })
const win = (op: 'minimize' | 'maximize' | 'close') => (): void => argo.act({ type: 'window', op })

function menus(state: AppState): { id: string; title: ReactNode; label: string; entries: MenuEntry[] }[] {
  const { id, name } = state.active
  const finder = id === FINDER
  const windows = state.running.find((a) => a.id === id)?.windows ?? []
  const none = windows.length === 0

  const apple: MenuEntry[] = [
    { label: 'Ten komputer: informacje', icon: 'info', run: system('about') },
    '-',
    { label: 'Ustawienia systemowe…', icon: 'gear', run: system('settings') },
    { label: 'Ustawienia ArgoDock…', icon: 'sliders', run: () => argo.act({ type: 'openSettings' }) },
    { label: 'Microsoft Store', icon: 'bag', run: system('store') },
    '-',
    { label: 'Wymuś koniec…', icon: 'stop', run: system('taskmgr') },
    '-',
    { label: 'Uśpij', icon: 'moon', run: system('sleep') },
    { label: 'Uruchom ponownie…', icon: 'restart', run: system('restart') },
    { label: 'Wyłącz…', icon: 'power', run: system('shutdown') },
    '-',
    { label: 'Zablokuj ekran', icon: 'lock', shortcut: '⊞L', run: system('lock') },
    { label: 'Wyloguj się…', icon: 'person', run: system('logout') }
  ]

  const appMenu: MenuEntry[] = finder
    ? [
        { label: 'Nowe okno Findera', icon: 'windowPlus', run: () => argo.act({ type: 'newWindow', id: FINDER }) },
        '-',
        { label: 'Opróżnij Kosz…', icon: 'trash', disabled: !state.trashFull, run: () => argo.act({ type: 'emptyTrash' }) },
        '-',
        { label: 'Zakończ ArgoDock', icon: 'power', run: system('quit') }
      ]
    : [
        { label: 'Nowe okno', icon: 'windowPlus', run: () => argo.act({ type: 'newWindow', id }) },
        ...(state.pinned.some((a) => a.id === id)
          ? [{ label: 'Usuń z Docka', icon: 'close' as const, run: () => argo.act({ type: 'unpin', id }) }]
          : [{ label: 'Zachowaj w Docku', icon: 'plus' as const, run: () => pinRunning(state, id) }]),
        '-',
        { label: `Zakończ: ${name}`, icon: 'power', shortcut: '⌥F4', run: () => argo.act({ type: 'quitApp', id }) }
      ]

  const list = [
    { id: 'apple', title: <AppleLogo />, label: 'Menu Apple', entries: apple },
    { id: 'app', title: <strong>{name}</strong>, label: name, entries: appMenu },
    {
      id: 'file', title: 'Plik', label: 'Plik', entries: [
        { label: 'Nowe', icon: 'windowPlus', shortcut: '⌃N', disabled: none, run: press(CTRL, key('N')) },
        { label: 'Otwórz…', icon: 'folder', shortcut: '⌃O', disabled: none || finder, run: press(CTRL, key('O')) },
        '-',
        { label: 'Zachowaj', icon: 'save', shortcut: '⌃S', disabled: none || finder, run: press(CTRL, key('S')) },
        { label: 'Drukuj…', icon: 'print', shortcut: '⌃P', disabled: none || finder, run: press(CTRL, key('P')) },
        '-',
        { label: 'Zamknij kartę', icon: 'close', shortcut: '⌃W', disabled: none, run: press(CTRL, key('W')) },
        { label: 'Zamknij okno', icon: 'close', shortcut: '⌥F4', disabled: none, run: win('close') }
      ] as MenuEntry[]
    },
    {
      id: 'edit', title: 'Edycja', label: 'Edycja', entries: [
        { label: 'Cofnij', icon: 'undo', shortcut: '⌃Z', disabled: none, run: press(CTRL, key('Z')) },
        { label: 'Przywróć', icon: 'redo', shortcut: '⌃Y', disabled: none, run: press(CTRL, key('Y')) },
        '-',
        { label: 'Wytnij', icon: 'cut', shortcut: '⌃X', disabled: none, run: press(CTRL, key('X')) },
        { label: 'Kopiuj', icon: 'copy', shortcut: '⌃C', disabled: none, run: press(CTRL, key('C')) },
        { label: 'Wklej', icon: 'paste', shortcut: '⌃V', disabled: none, run: press(CTRL, key('V')) },
        { label: 'Zaznacz wszystko', icon: 'select', shortcut: '⌃A', disabled: none, run: press(CTRL, key('A')) },
        '-',
        { label: 'Znajdź…', icon: 'search', shortcut: '⌃F', disabled: none, run: press(CTRL, key('F')) }
      ] as MenuEntry[]
    },
    {
      id: 'view', title: 'Widok', label: 'Widok', entries: [
        { label: 'Powiększ', icon: 'zoomIn', shortcut: '⌃+', disabled: none, run: press(CTRL, 0xbb) },
        { label: 'Pomniejsz', icon: 'zoomOut', shortcut: '⌃−', disabled: none, run: press(CTRL, 0xbd) },
        { label: 'Rozmiar rzeczywisty', icon: 'search', shortcut: '⌃0', disabled: none, run: press(CTRL, key('0')) },
        '-',
        { label: 'Pełny ekran', icon: 'expand', shortcut: 'F11', disabled: none, run: press(0x7a) }
      ] as MenuEntry[]
    }
  ]
  if (finder) {
    list.push({
      id: 'go', title: 'Idź', label: 'Idź', entries: [
        { label: 'Folder domowy', icon: 'home', run: folder('home') },
        { label: 'Biurko', icon: 'desktop', run: folder('desktop') },
        { label: 'Dokumenty', icon: 'doc', run: folder('documents') },
        { label: 'Pobrane', icon: 'download', run: folder('downloads') },
        '-',
        { label: 'Obrazy', icon: 'photo', run: folder('pictures') },
        { label: 'Muzyka', icon: 'music', run: folder('music') },
        { label: 'Filmy', icon: 'film', run: folder('videos') }
      ]
    })
  }
  list.push(
    {
      id: 'window', title: 'Okno', label: 'Okno', entries: [
        { label: 'Minimalizuj', icon: 'minimize', disabled: none, run: win('minimize') },
        { label: 'Maksymalizuj lub przywróć', icon: 'expand', disabled: none, run: win('maximize') },
        ...(windows.length ? ['-' as const] : []),
        ...windows.slice(0, 12).map((w): MenuEntry => ({
          label: w.title, icon: 'window', run: () => argo.act({ type: 'focusWindow', hwnd: w.hwnd })
        }))
      ]
    },
    {
      id: 'help', title: 'Pomoc', label: 'Pomoc', entries: [
        { label: finder ? 'Pomoc systemu' : `Pomoc: ${name}`, icon: 'help', shortcut: 'F1', disabled: none, run: press(0x70) },
        { label: 'Paleta poleceń', icon: 'search', shortcut: '⌃⇧P', disabled: none || finder, run: press(CTRL, SHIFT, key('P')) }
      ]
    }
  )
  return list
}

function pinRunning(state: AppState, id: string): void {
  const app = state.running.find((a) => a.id === id)
  if (app) argo.act({ type: 'pin', app })
}

export function TopBar({ state }: { state: AppState }) {
  const [open, setOpen] = useState<string | null>(null)
  const [anchor, setAnchor] = useState({ left: 0, right: 0 })
  const [lightText, setLightText] = useState(state.dark)
  const [online, setOnline] = useState(navigator.onLine)
  const bar = useRef<HTMLDivElement>(null)
  const renderer = useGlassRenderer()
  const { settings } = state
  const now = useNow(settings.clockSeconds)
  const close = (): void => setOpen(null)
  usePopup(open !== null, close)

  useEffect(() => {
    const update = (): void => setOnline(navigator.onLine)
    addEventListener('online', update)
    addEventListener('offline', update)
    return () => {
      removeEventListener('online', update)
      removeEventListener('offline', update)
    }
  }, [])
  useEffect(() => {
    if (!renderer) return
    renderer.lumaRegion = () => bar.current?.getBoundingClientRect() ?? null
    // Dwa progi, żeby tekst nie migał na tle o średniej jasności.
    renderer.onLuma = (l) => setLightText((light) => (light ? l < 0.62 : l < 0.5))
    renderer.measure()
  }, [renderer])

  const list = menus(state).filter((m) => settings.barMenus || m.id === 'apple' || m.id === 'app')
  const current = list.find((m) => m.id === open)

  const toggle = (id: string, el: Element): void => {
    const r = el.getBoundingClientRect()
    setAnchor({ left: r.left, right: innerWidth - r.right })
    setOpen(open === id ? null : id)
  }
  const title = (id: string, label: string, content: ReactNode, className = '') => (
    <button
      key={id}
      aria-label={label}
      aria-haspopup="true"
      aria-expanded={open === id}
      className={`bar-item ${className}`}
      onMouseDown={(e) => toggle(id, e.currentTarget)}
      onMouseEnter={(e) => open && open !== id && toggle(id, e.currentTarget)}
    >
      {content}
    </button>
  )

  const glass = material('bar', lightText)
  if (!state.settings.barBackground) Object.assign(glass, { blur: 0, edge: 0.01, bend: 0, rim: 0, tint: [0, 0, 0, 0] })
  const day = now.toLocaleDateString('pl', { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
  const time = now.toLocaleTimeString('pl', { hour: '2-digit', minute: '2-digit', second: settings.clockSeconds ? '2-digit' : undefined })
  const right = { right: Math.max(8, Math.min(anchor.right, innerWidth - 340)) }

  return (
    <>
      <Glass glass={glass} ref={bar} className={`bar ${lightText ? 'on-dark' : 'on-light'}`} data-hit data-popup>
        <nav>{list.map((m) => title(m.id, m.label, m.title, m.id === 'apple' ? 'apple' : ''))}</nav>
        <div className="bar-status">
          {state.battery && (
            <button className="bar-item" aria-label={`Bateria: ${state.battery.percent}%`} onClick={system('battery')}>
              <span className="tabular">{state.battery.percent}%</span>
              <Battery {...state.battery} />
            </button>
          )}
          {settings.barNetwork && (
            <button className="bar-item" aria-label={online ? 'Sieć: połączono' : 'Sieć: brak połączenia'} onClick={system('network')}>
              <Wifi off={!online} />
            </button>
          )}
          {settings.barSound && state.volume && title('sound', 'Dźwięk', <Speaker {...state.volume} />)}
          {settings.barSearch && (
            <button className="bar-item" aria-label="Szukaj aplikacji" onClick={() => argo.act({ type: 'launcher' })}>
              <Symbol name="search" size={16} />
            </button>
          )}
          {title('control', 'Centrum sterowania', <Symbol name="sliders" size={17} />)}
          {title('calendar', 'Powiadomienia i kalendarz', <>{settings.clockDate && <span>{day}</span>}<span className="tabular">{time}</span></>, 'clock')}
        </div>
      </Glass>

      {!open && <VolumeHud state={state} />}
      <Banners dark={state.dark} paused={open === 'calendar'} seconds={settings.bannerTime} content={settings.bannerContent} />

      {current && (
        <Glass
          key={current.id}
          glass={material('menu', state.dark)}
          className="menu from-top"
          style={{ left: Math.min(anchor.left - 4, innerWidth - 300) }}
          data-hit
          data-popup
        >
          <MenuList entries={current.entries} close={close} />
        </Glass>
      )}
      {(open === 'control' || open === 'sound') && <ControlCenter state={state} online={online} compact={open === 'sound'} style={right} close={close} />}
      {open === 'calendar' && <CalendarPanel now={now} dark={state.dark} style={right} close={close} />}
    </>
  )
}
