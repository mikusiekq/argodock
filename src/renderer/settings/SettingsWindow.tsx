import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { t } from '../../shared/i18n'
import type { AppState, Settings, UpdateState } from '../../shared/types'
import { argo } from '../ui/hooks'
import { Slider } from '../ui/Slider'
import { Logo } from '../ui/Logo'
import { Symbol, type SymbolName } from '../ui/symbols'
import { Silk } from './Silk'

type Toggle = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

type Tab = 'general' | 'look' | 'dock' | 'bar' | 'windows' | 'notifications' | 'desktop'
const allTabs = (): { id: Tab; label: string; icon: SymbolName }[] => [
  { id: 'general', label: t('Ogólne', 'General'), icon: 'gear' },
  { id: 'look', label: t('Wygląd', 'Appearance'), icon: 'contrast' },
  { id: 'dock', label: 'Dock', icon: 'grid' },
  { id: 'bar', label: t('Pasek menu', 'Menu Bar'), icon: 'sliders' },
  { id: 'windows', label: t('Okna', 'Windows'), icon: 'window' },
  { id: 'notifications', label: t('Powiadomienia', 'Notifications'), icon: 'bell' },
  { id: 'desktop', label: t('Biurko', 'Desktop'), icon: 'desktop' }
]

const updateTexts = (): Record<UpdateState['status'], string> => ({
  idle: '',
  checking: t('Sprawdzanie…', 'Checking…'),
  current: t('Masz najnowszą wersję', 'You have the latest version'),
  downloading: t('Pobieranie nowej wersji…', 'Downloading the new version…'),
  ready: t('Nowa wersja jest gotowa', 'A new version is ready'),
  installing: t('Instalowanie…', 'Installing…'),
  error: t('Nie udało się pobrać aktualizacji. Sprawdź połączenie i spróbuj ponownie.', "Couldn't download the update. Check your connection and try again.")
})

const accents = (): [string, string][] => [
  ['#0a7aff', t('Niebieski', 'Blue')], ['#8e5cf7', t('Fioletowy', 'Purple')], ['#f2468f', t('Różowy', 'Pink')], ['#e5383b', t('Czerwony', 'Red')],
  ['#e8730c', t('Pomarańczowy', 'Orange')], ['#b98900', t('Żółty', 'Yellow')], ['#2a9d4a', t('Zielony', 'Green')], ['#73777f', t('Grafitowy', 'Graphite')]
]

const patch = (p: Partial<Settings>): void => argo.act({ type: 'settings', patch: p })

export function SettingsWindow({ state }: { state: AppState }) {
  const { settings, update } = state
  const updating = update.status === 'checking' || update.status === 'downloading' || update.status === 'installing'
  const [tab, setTab] = useState<Tab>('general')
  const [closing, setClosing] = useState(false)
  // Powitanie zostaje do zamknięcia okna, nawet gdy stan w międzyczasie się zmieni.
  const [welcome] = useState(state.firstRun)
  const leaving = useRef(false)

  const close = (): void => {
    if (leaving.current) return
    leaving.current = true
    setClosing(true)
    setTimeout(() => window.close(), 170)
  }
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close()
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [])

  const toggle = (name: Toggle, label: string, hint?: string) => (
    <label className="row">
      <span>{label}{hint && <small>{hint}</small>}</span>
      <input type="checkbox" role="switch" className="switch" checked={settings[name]} onChange={(e) => patch({ [name]: e.target.checked })} />
    </label>
  )

  function choice<K extends keyof Settings>(name: K, label: string, options: readonly (readonly [Settings[K], string])[], hint?: string) {
    return (
      <div className="row">
        <span>{label}{hint && <small>{hint}</small>}</span>
        <div className="segments" role="radiogroup" aria-label={label}>
          {options.map(([value, text]) => (
            <button key={text} role="radio" aria-checked={settings[name] === value} onClick={() => patch({ [name]: value })}>{text}</button>
          ))}
        </div>
      </div>
    )
  }

  const pages: Record<Tab, ReactNode> = {
    look: (
      <>
        <section className="card">
          {choice('theme', t('Motyw', 'Theme'), [['system', t('Jak Windows', 'Match Windows')], ['light', t('Jasny', 'Light')], ['dark', t('Ciemny', 'Dark')]], t('Dotyczy paska menu, Docka i ich paneli', 'Applies to the menu bar, the Dock and their panels'))}
          <div className="row">
            <span>{t('Kolor akcentu', 'Accent color')}</span>
            <div className="swatches" role="radiogroup" aria-label={t('Kolor akcentu', 'Accent color')}>
              {accents().map(([color, name]) => (
                <button key={color} role="radio" aria-checked={settings.accent === color} aria-label={name} title={name} style={{ background: color }} onClick={() => patch({ accent: color })} />
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <div className="row">
            <span>{t('Krycie szkła', 'Glass opacity')}<small>{t('W lewo bardziej przejrzyste, w prawo czytelniejsze', 'Clearer to the left, easier to read to the right')}</small></span>
            <Slider label={t('Krycie szkła', 'Glass opacity')} min={0} max={1} value={settings.glassDensity} onChange={(v) => patch({ glassDensity: v })} />
          </div>
          {toggle('barBackground', t('Szklane tło paska menu', 'Glass background for the menu bar'))}
          {toggle('liveGlass', t('Szkło na żywo', 'Live glass'), t('Szkło załamuje okna pod spodem, a nie tylko tapetę. Pasek i Dock znikną wtedy ze zrzutów ekranu.', 'The glass bends the windows behind it, not only the wallpaper. The menu bar and the Dock will not show up in screenshots.'))}
        </section>
      </>
    ),
    general: (
      <>
        {welcome && (
          <section className="card welcome">
            <b>{t('Dock zajął miejsce paska zadań', 'The Dock took over from the taskbar')}</b>
            <p>{t('Pasek Windows wróci, gdy zamkniesz ArgoDock albo wyłączysz jego ukrywanie poniżej. Do tego okna wrócisz z menu z jabłkiem.', 'The Windows taskbar comes back when you quit ArgoDock or stop hiding it below. You can reopen this window from the apple menu.')}</p>
          </section>
        )}
        <section className="card">
          {toggle('hideTaskbar', t('Ukryj pasek zadań Windows', 'Hide the Windows taskbar'))}
          {toggle('winKey', t('Klawisz Windows otwiera aplikacje', 'Windows key opens apps'), t('Zamiast menu Start. Skróty takie jak Win+E działają bez zmian.', 'Instead of the Start menu. Shortcuts like Win+E keep working.'))}
          {toggle('openAtLogin', t('Otwieraj przy logowaniu', 'Open at login'))}
        </section>
        <section className="card">
          {choice('language', t('Język', 'Language'), [['system', t('Jak Windows', 'Match Windows')], ['pl', 'Polski'], ['en', 'English']])}
        </section>
        <section className="card">
          {toggle('allDisplays', t('Pokazuj na wszystkich monitorach', 'Show on all displays'))}
          {toggle('reserveSpace', t('Nie zasłaniaj okien', 'Keep windows clear'), t('Zmaksymalizowane okna nie wchodzą pod pasek menu ani pod stale widoczny Dock', 'Maximized windows stay out from under the menu bar and an always visible Dock'))}
        </section>
        <section className="card">
          {toggle('autoUpdate', t('Aktualizuj automatycznie', 'Update automatically'), t('Nowa wersja instaluje się przy starcie. Gdy ArgoDock już działa, dostaniesz powiadomienie.', 'New versions install at startup. If ArgoDock is already running, you get a notification.'))}
          <div className="row">
            <span>{t('Wersja', 'Version')} {state.version}<small role="status">{updateTexts()[update.status]}</small></span>
            {update.status === 'ready' ? (
              <button className="glass-button" onClick={() => argo.act({ type: 'updateInstall' })}>{t('Zainstaluj', 'Install')} {update.version}</button>
            ) : (
              <button className="glass-button" disabled={updating} onClick={() => argo.act({ type: 'updateCheck' })}>{t('Sprawdź aktualizacje', 'Check for updates')}</button>
            )}
          </div>
        </section>
        <section className="card">
          <div className="row">
            <span>{t('Ustawienia domyślne', 'Default settings')}<small>{t('Aplikacje w Docku i układ biurka zostaną bez zmian', 'Your Dock apps and desktop layout will stay the same')}</small></span>
            <button className="glass-button" onClick={() => argo.act({ type: 'settingsReset' })}>{t('Przywróć…', 'Restore…')}</button>
          </div>
        </section>
      </>
    ),
    dock: (
      <>
        <section className="card">
          <div className="row">
            <span>{t('Rozmiar', 'Size')}</span>
            <Slider label={t('Rozmiar Docka', 'Dock size')} min={36} max={84} value={settings.iconSize} onChange={(v) => patch({ iconSize: Math.round(v), magnifiedSize: Math.max(settings.magnifiedSize, Math.round(v) + 8) })} />
          </div>
          {toggle('magnify', t('Powiększaj ikony pod kursorem', 'Magnify icons under the cursor'))}
          {settings.magnify && (
            <div className="row">
              <span>{t('Powiększenie', 'Magnification')}</span>
              <Slider label={t('Powiększenie', 'Magnification')} min={settings.iconSize + 8} max={128} value={settings.magnifiedSize} onChange={(v) => patch({ magnifiedSize: Math.round(v) })} />
            </div>
          )}
        </section>
        <section className="card">
          {choice('hideDock', t('Ukrywaj Dock', 'Hide the Dock'), [['never', t('Nigdy', 'Never')], ['apps', t('W aplikacjach', 'In apps')], ['always', t('Zawsze', 'Always')]], t('Wraca, gdy zjedziesz kursorem do dolnej krawędzi', 'Comes back when you move the cursor to the bottom edge'))}
          {toggle('clickMinimizes', t('Klikanie ikony chowa aktywną aplikację', 'Clicking an icon hides the active app'), t('Wyłączone: kliknięcie tylko wyciąga okna na wierzch', 'Off: a click only brings windows to the front'))}
        </section>
        <section className="card">
          {toggle('dockRunning', t('Pokazuj otwarte aplikacje spoza Docka', 'Show open apps that are not in the Dock'))}
          {toggle('dockDownloads', t('Pokazuj Pobrane', 'Show Downloads'))}
          {toggle('dockTrash', t('Pokazuj Kosz', 'Show Trash'))}
        </section>
        <section className="card">
          {toggle('dockDots', t('Kropki pod otwartymi aplikacjami', 'Dots under open apps'))}
          {toggle('dockLabels', t('Nazwy nad ikonami', 'Names above icons'))}
          {toggle('dockBounce', t('Ikony skaczą przy uruchamianiu', 'Icons bounce when apps open'))}
        </section>
        <section className="card">
          <div className="row">
            <span>{t('Dodaj program do Docka', 'Add a program to the Dock')}<small>{t('Ikonę możesz też przeciągnąć z panelu aplikacji', 'You can also drag an icon from the apps panel')}</small></span>
            <button className="glass-button" onClick={() => argo.act({ type: 'pickApp' })}>{t('Wybierz plik…', 'Choose file…')}</button>
          </div>
        </section>
      </>
    ),
    bar: (
      <>
        <section className="card">
          {toggle('clockDate', t('Data przy zegarze', 'Date next to the clock'))}
          {toggle('clockSeconds', t('Sekundy na zegarze', 'Seconds on the clock'))}
        </section>
        <section className="card">
          {toggle('volumeHud', t('Zmiana głośności jak w macOS', 'macOS style volume control'), t('Klawisze głośności pokazują szklany suwak zamiast dymka Windows. Z Shift i Alt krok jest mniejszy.', 'Volume keys show a glass slider instead of the Windows flyout. Hold Shift and Alt for smaller steps.'))}
        </section>
        <section className="card">
          {toggle('barMenus', t('Menu aplikacji', 'App menus'), t('Plik, Edycja, Widok i pozostałe. Wyłączone: zostaje jabłko i nazwa aplikacji.', 'File, Edit, View and the rest. Off: only the apple and the app name stay.'))}
          {toggle('barNetwork', t('Ikona sieci', 'Network icon'))}
          {toggle('barSound', t('Ikona dźwięku', 'Sound icon'))}
          {toggle('barSearch', t('Ikona wyszukiwania', 'Search icon'))}
        </section>
      </>
    ),
    windows: (
      <section className="card">
        {toggle('titleBars', t('Paski okien z trzema przyciskami', 'Title bars with three buttons'), t('Działa w oknach ze zwykłym paskiem Windows', 'Works in windows with a standard Windows title bar'))}
        {toggle('windowAnimations', t('Okna wpadają do Docka przy minimalizowaniu', 'Windows fly into the Dock when minimized'))}
        {settings.windowAnimations && choice('animationSpeed', t('Szybkość animacji', 'Animation speed'), [['slow', t('Wolna', 'Slow')], ['normal', t('Normalna', 'Normal')], ['fast', t('Szybka', 'Fast')]])}
      </section>
    ),
    notifications: (
      <section className="card">
        {toggle('notifications', t('Powiadomienia jak w macOS', 'macOS style notifications'), t('Baner w rogu zamiast dymka Windows, a lista pod zegarem', 'A banner in the corner instead of the Windows popup, with a list under the clock'))}
        {settings.notifications && toggle('doNotDisturb', t('Nie przeszkadzać', 'Do Not Disturb'), t('Bez banerów, powiadomienia trafiają tylko na listę', 'No banners, notifications only go to the list'))}
        {settings.notifications && !settings.doNotDisturb && choice('bannerTime', t('Baner znika po', 'Banner disappears after'), [[3, '3 s'], [5, '5 s'], [10, '10 s'], [20, '20 s']])}
        {settings.notifications && !settings.doNotDisturb && toggle('bannerContent', t('Pokazuj treść w banerach', 'Show content in banners'), t('Wyłączone: widać tylko nazwę aplikacji', 'Off: only the app name is visible'))}
      </section>
    ),
    desktop: (
      <>
        <section className="card">
          {toggle('desktopIcons', t('Ikony na biurku jak w macOS', 'macOS style desktop icons'))}
          {settings.desktopIcons && toggle('desktopApps', t('Pokazuj aplikacje', 'Show apps'), t('Wyłączone: na biurku zostają pliki i foldery, a aplikacje są w Docku', 'Off: files and folders stay on the desktop, apps are in the Dock'))}
        </section>
        {settings.desktopIcons && (
          <section className="card">
            <div className="row">
              <span>{t('Rozmiar ikon', 'Icon size')}</span>
              <Slider label={t('Rozmiar ikon na biurku', 'Desktop icon size')} min={49} max={112} value={settings.desktopIconSize} onChange={(v) => patch({ desktopIconSize: Math.round(v) })} />
            </div>
            {choice('desktopSide', t('Układaj ikony od', 'Arrange icons from'), [['left', t('Lewej', 'The left')], ['right', t('Prawej', 'The right')]])}
            <div className="row">
              <span>{t('Ułóż ikony od nowa', 'Arrange icons again')}</span>
              <button className="glass-button" onClick={() => argo.act({ type: 'desktopArrange' })}>{t('Uporządkuj', 'Clean up')}</button>
            </div>
          </section>
        )}
      </>
    )
  }

  const tabs = allTabs()
  const index = tabs.findIndex(({ id }) => id === tab)
  return (
    <div className={`window${closing ? ' closing' : ''}`}>
      <Silk />
      <aside className="sidebar">
        <h1 className="wordmark"><Logo />argodock</h1>
        <nav style={{ '--index': index } as CSSProperties}>
          <i className="marker" />
          {tabs.map(({ id, label, icon }) => (
            <button key={id} aria-current={id === tab ? 'page' : undefined} onClick={() => setTab(id)}>
              <Symbol name={icon} size={18} />{label}
            </button>
          ))}
        </nav>
        <button className="quit" onClick={() => argo.act({ type: 'system', command: 'quit' })}>
          <Symbol name="power" size={18} />{t('Zakończ ArgoDock', 'Quit ArgoDock')}
        </button>
      </aside>
      <main>
        <header><h2>{tabs[index].label}</h2></header>
        <div className="page" key={tab}>{pages[tab]}</div>
      </main>
      <button className="close" aria-label={t('Zamknij ustawienia', 'Close settings')} onClick={close}><Symbol name="close" size={17} /></button>
    </div>
  )
}
