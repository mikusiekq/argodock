import { useEffect, useRef, useState, type ReactNode } from 'react'
import { locale, t } from '../../shared/i18n'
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
    { label: t('Ten komputer: informacje', 'About This PC'), icon: 'info', run: system('about') },
    '-',
    { label: t('Ustawienia systemowe…', 'System Settings…'), icon: 'gear', run: system('settings') },
    { label: t('Ustawienia ArgoDock…', 'ArgoDock Settings…'), icon: 'sliders', run: () => argo.act({ type: 'openSettings' }) },
    { label: 'Microsoft Store', icon: 'bag', run: system('store') },
    '-',
    { label: t('Wymuś koniec…', 'Force Quit…'), icon: 'stop', run: system('taskmgr') },
    '-',
    { label: t('Uśpij', 'Sleep'), icon: 'moon', run: system('sleep') },
    { label: t('Uruchom ponownie…', 'Restart…'), icon: 'restart', run: system('restart') },
    { label: t('Wyłącz…', 'Shut Down…'), icon: 'power', run: system('shutdown') },
    '-',
    { label: t('Zablokuj ekran', 'Lock Screen'), icon: 'lock', shortcut: '⊞L', run: system('lock') },
    { label: t('Wyloguj się…', 'Log Out…'), icon: 'person', run: system('logout') }
  ]

  const appMenu: MenuEntry[] = finder
    ? [
        { label: t('Nowe okno Findera', 'New Finder Window'), icon: 'windowPlus', run: () => argo.act({ type: 'newWindow', id: FINDER }) },
        '-',
        { label: t('Opróżnij Kosz…', 'Empty Trash…'), icon: 'trash', disabled: !state.trashFull, run: () => argo.act({ type: 'emptyTrash' }) },
        '-',
        { label: t('Zakończ ArgoDock', 'Quit ArgoDock'), icon: 'power', run: system('quit') }
      ]
    : [
        { label: t('Nowe okno', 'New Window'), icon: 'windowPlus', run: () => argo.act({ type: 'newWindow', id }) },
        ...(state.pinned.some((a) => a.id === id)
          ? [{ label: t('Usuń z Docka', 'Remove from Dock'), icon: 'close' as const, run: () => argo.act({ type: 'unpin', id }) }]
          : [{ label: t('Zachowaj w Docku', 'Keep in Dock'), icon: 'plus' as const, run: () => pinRunning(state, id) }]),
        '-',
        { label: t(`Zakończ: ${name}`, `Quit ${name}`), icon: 'power', shortcut: '⌥F4', run: () => argo.act({ type: 'quitApp', id }) }
      ]

  const list = [
    { id: 'apple', title: <AppleLogo />, label: t('Menu Apple', 'Apple menu'), entries: apple },
    { id: 'app', title: <strong>{name}</strong>, label: name, entries: appMenu },
    {
      id: 'file', title: t('Plik', 'File'), label: t('Plik', 'File'), entries: [
        { label: t('Nowe', 'New'), icon: 'windowPlus', shortcut: '⌃N', disabled: none, run: press(CTRL, key('N')) },
        { label: t('Otwórz…', 'Open…'), icon: 'folder', shortcut: '⌃O', disabled: none || finder, run: press(CTRL, key('O')) },
        '-',
        { label: t('Zachowaj', 'Save'), icon: 'save', shortcut: '⌃S', disabled: none || finder, run: press(CTRL, key('S')) },
        { label: t('Drukuj…', 'Print…'), icon: 'print', shortcut: '⌃P', disabled: none || finder, run: press(CTRL, key('P')) },
        '-',
        { label: t('Zamknij kartę', 'Close Tab'), icon: 'close', shortcut: '⌃W', disabled: none, run: press(CTRL, key('W')) },
        { label: t('Zamknij okno', 'Close Window'), icon: 'close', shortcut: '⌥F4', disabled: none, run: win('close') }
      ] as MenuEntry[]
    },
    {
      id: 'edit', title: t('Edycja', 'Edit'), label: t('Edycja', 'Edit'), entries: [
        { label: t('Cofnij', 'Undo'), icon: 'undo', shortcut: '⌃Z', disabled: none, run: press(CTRL, key('Z')) },
        { label: t('Przywróć', 'Redo'), icon: 'redo', shortcut: '⌃Y', disabled: none, run: press(CTRL, key('Y')) },
        '-',
        { label: t('Wytnij', 'Cut'), icon: 'cut', shortcut: '⌃X', disabled: none, run: press(CTRL, key('X')) },
        { label: t('Kopiuj', 'Copy'), icon: 'copy', shortcut: '⌃C', disabled: none, run: press(CTRL, key('C')) },
        { label: t('Wklej', 'Paste'), icon: 'paste', shortcut: '⌃V', disabled: none, run: press(CTRL, key('V')) },
        { label: t('Zaznacz wszystko', 'Select All'), icon: 'select', shortcut: '⌃A', disabled: none, run: press(CTRL, key('A')) },
        '-',
        { label: t('Znajdź…', 'Find…'), icon: 'search', shortcut: '⌃F', disabled: none, run: press(CTRL, key('F')) }
      ] as MenuEntry[]
    },
    {
      id: 'view', title: t('Widok', 'View'), label: t('Widok', 'View'), entries: [
        { label: t('Powiększ', 'Zoom In'), icon: 'zoomIn', shortcut: '⌃+', disabled: none, run: press(CTRL, 0xbb) },
        { label: t('Pomniejsz', 'Zoom Out'), icon: 'zoomOut', shortcut: '⌃−', disabled: none, run: press(CTRL, 0xbd) },
        { label: t('Rozmiar rzeczywisty', 'Actual Size'), icon: 'search', shortcut: '⌃0', disabled: none, run: press(CTRL, key('0')) },
        '-',
        { label: t('Pełny ekran', 'Full Screen'), icon: 'expand', shortcut: 'F11', disabled: none, run: press(0x7a) }
      ] as MenuEntry[]
    }
  ]
  if (finder) {
    list.push({
      id: 'go', title: t('Idź', 'Go'), label: t('Idź', 'Go'), entries: [
        { label: t('Folder domowy', 'Home'), icon: 'home', run: folder('home') },
        { label: t('Biurko', 'Desktop'), icon: 'desktop', run: folder('desktop') },
        { label: t('Dokumenty', 'Documents'), icon: 'doc', run: folder('documents') },
        { label: t('Pobrane', 'Downloads'), icon: 'download', run: folder('downloads') },
        '-',
        { label: t('Obrazy', 'Pictures'), icon: 'photo', run: folder('pictures') },
        { label: t('Muzyka', 'Music'), icon: 'music', run: folder('music') },
        { label: t('Filmy', 'Movies'), icon: 'film', run: folder('videos') }
      ]
    })
  }
  list.push(
    {
      id: 'window', title: t('Okno', 'Window'), label: t('Okno', 'Window'), entries: [
        { label: t('Minimalizuj', 'Minimize'), icon: 'minimize', disabled: none, run: win('minimize') },
        { label: t('Maksymalizuj lub przywróć', 'Zoom'), icon: 'expand', disabled: none, run: win('maximize') },
        ...(windows.length ? ['-' as const] : []),
        ...windows.slice(0, 12).map((w): MenuEntry => ({
          label: w.title, icon: 'window', run: () => argo.act({ type: 'focusWindow', hwnd: w.hwnd })
        }))
      ]
    },
    {
      id: 'help', title: t('Pomoc', 'Help'), label: t('Pomoc', 'Help'), entries: [
        { label: finder ? t('Pomoc systemu', 'System Help') : t(`Pomoc: ${name}`, `${name} Help`), icon: 'help', shortcut: 'F1', disabled: none, run: press(0x70) },
        { label: t('Paleta poleceń', 'Command Palette'), icon: 'search', shortcut: '⌃⇧P', disabled: none || finder, run: press(CTRL, SHIFT, key('P')) }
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
  const day = now.toLocaleDateString(locale(), { weekday: 'short', day: 'numeric', month: 'short' }).replace(',', '')
  const time = now.toLocaleTimeString(locale(), { hour: locale() === 'en-US' ? 'numeric' : '2-digit', minute: '2-digit', second: settings.clockSeconds ? '2-digit' : undefined })
  const right = { right: Math.max(8, Math.min(anchor.right, innerWidth - 340)) }

  return (
    <>
      <Glass glass={glass} ref={bar} className={`bar ${lightText ? 'on-dark' : 'on-light'}`} data-hit data-popup>
        <nav>{list.map((m) => title(m.id, m.label, m.title, m.id === 'apple' ? 'apple' : ''))}</nav>
        <div className="bar-status">
          {state.battery && (
            <button className="bar-item" aria-label={t(`Bateria: ${state.battery.percent}%`, `Battery: ${state.battery.percent}%`)} onClick={system('battery')}>
              <span className="tabular">{state.battery.percent}%</span>
              <Battery {...state.battery} />
            </button>
          )}
          {settings.barNetwork && (
            <button className="bar-item" aria-label={online ? t('Sieć: połączono', 'Network: connected') : t('Sieć: brak połączenia', 'Network: not connected')} onClick={system('network')}>
              <Wifi off={!online} />
            </button>
          )}
          {settings.barSound && state.volume && title('sound', t('Dźwięk', 'Sound'), <Speaker {...state.volume} />)}
          {settings.barSearch && (
            <button className="bar-item" aria-label={t('Szukaj aplikacji', 'Search apps')} onClick={() => argo.act({ type: 'launcher' })}>
              <Symbol name="search" size={16} />
            </button>
          )}
          {title('control', t('Centrum sterowania', 'Control Center'), <Symbol name="sliders" size={17} />)}
          {title('calendar', t('Powiadomienia i kalendarz', 'Notifications and calendar'), <>{settings.clockDate && <span>{day}</span>}<span className="tabular">{time}</span></>, 'clock')}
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
