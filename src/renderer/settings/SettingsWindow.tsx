import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { AppState, Settings, UpdateState } from '../../shared/types'
import { argo } from '../ui/hooks'
import { Slider } from '../ui/Slider'
import { Logo } from '../ui/Logo'
import { Symbol, type SymbolName } from '../ui/symbols'
import { Silk } from './Silk'

type Toggle = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings]

const tabs = [
  { id: 'general', label: 'Ogólne', icon: 'gear' },
  { id: 'look', label: 'Wygląd', icon: 'contrast' },
  { id: 'dock', label: 'Dock', icon: 'grid' },
  { id: 'bar', label: 'Pasek menu', icon: 'sliders' },
  { id: 'windows', label: 'Okna', icon: 'window' },
  { id: 'notifications', label: 'Powiadomienia', icon: 'bell' },
  { id: 'desktop', label: 'Biurko', icon: 'desktop' }
] as const satisfies { id: string; label: string; icon: SymbolName }[]
type Tab = (typeof tabs)[number]['id']

const updateTexts: Record<UpdateState['status'], string> = {
  idle: '',
  checking: 'Sprawdzanie…',
  current: 'Masz najnowszą wersję',
  downloading: 'Pobieranie nowej wersji…',
  ready: 'Nowa wersja jest gotowa',
  installing: 'Instalowanie…',
  error: 'Nie udało się pobrać aktualizacji. Sprawdź połączenie i spróbuj ponownie.'
}

const accents = [
  ['#0a7aff', 'Niebieski'], ['#8e5cf7', 'Fioletowy'], ['#f2468f', 'Różowy'], ['#e5383b', 'Czerwony'],
  ['#e8730c', 'Pomarańczowy'], ['#b98900', 'Żółty'], ['#2a9d4a', 'Zielony'], ['#73777f', 'Grafitowy']
] as const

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
          {choice('theme', 'Motyw', [['system', 'Jak Windows'], ['light', 'Jasny'], ['dark', 'Ciemny']], 'Dotyczy paska menu, Docka i ich paneli')}
          <div className="row">
            <span>Kolor akcentu</span>
            <div className="swatches" role="radiogroup" aria-label="Kolor akcentu">
              {accents.map(([color, name]) => (
                <button key={color} role="radio" aria-checked={settings.accent === color} aria-label={name} title={name} style={{ background: color }} onClick={() => patch({ accent: color })} />
              ))}
            </div>
          </div>
        </section>
        <section className="card">
          <div className="row">
            <span>Krycie szkła<small>W lewo bardziej przejrzyste, w prawo czytelniejsze</small></span>
            <Slider label="Krycie szkła" min={0} max={1} value={settings.glassDensity} onChange={(v) => patch({ glassDensity: v })} />
          </div>
          {toggle('barBackground', 'Szklane tło paska menu')}
          {toggle('liveGlass', 'Szkło na żywo', 'Szkło załamuje okna pod spodem, a nie tylko tapetę. Pasek i Dock znikną wtedy ze zrzutów ekranu.')}
        </section>
      </>
    ),
    general: (
      <>
        {welcome && (
          <section className="card welcome">
            <b>Dock zajął miejsce paska zadań</b>
            <p>Pasek Windows wróci, gdy zamkniesz ArgoDock albo wyłączysz jego ukrywanie poniżej. Do tego okna wrócisz z menu z jabłkiem.</p>
          </section>
        )}
        <section className="card">
          {toggle('hideTaskbar', 'Ukryj pasek zadań Windows')}
          {toggle('winKey', 'Klawisz Windows otwiera aplikacje', 'Zamiast menu Start. Skróty takie jak Win+E działają bez zmian.')}
          {toggle('openAtLogin', 'Otwieraj przy logowaniu')}
        </section>
        <section className="card">
          {toggle('allDisplays', 'Pokazuj na wszystkich monitorach')}
          {toggle('reserveSpace', 'Nie zasłaniaj okien', 'Zmaksymalizowane okna nie wchodzą pod pasek menu ani pod stale widoczny Dock')}
        </section>
        <section className="card">
          {toggle('autoUpdate', 'Aktualizuj automatycznie', 'Nowa wersja instaluje się przy starcie. Gdy ArgoDock już działa, dostaniesz powiadomienie.')}
          <div className="row">
            <span>Wersja {state.version}<small role="status">{updateTexts[update.status]}</small></span>
            {update.status === 'ready' ? (
              <button className="glass-button" onClick={() => argo.act({ type: 'updateInstall' })}>Zainstaluj {update.version}</button>
            ) : (
              <button className="glass-button" disabled={updating} onClick={() => argo.act({ type: 'updateCheck' })}>Sprawdź aktualizacje</button>
            )}
          </div>
        </section>
        <section className="card">
          <div className="row">
            <span>Ustawienia domyślne<small>Aplikacje w Docku i układ biurka zostaną bez zmian</small></span>
            <button className="glass-button" onClick={() => argo.act({ type: 'settingsReset' })}>Przywróć…</button>
          </div>
        </section>
      </>
    ),
    dock: (
      <>
        <section className="card">
          <div className="row">
            <span>Rozmiar</span>
            <Slider label="Rozmiar Docka" min={36} max={84} value={settings.iconSize} onChange={(v) => patch({ iconSize: Math.round(v), magnifiedSize: Math.max(settings.magnifiedSize, Math.round(v) + 8) })} />
          </div>
          {toggle('magnify', 'Powiększaj ikony pod kursorem')}
          {settings.magnify && (
            <div className="row">
              <span>Powiększenie</span>
              <Slider label="Powiększenie" min={settings.iconSize + 8} max={128} value={settings.magnifiedSize} onChange={(v) => patch({ magnifiedSize: Math.round(v) })} />
            </div>
          )}
        </section>
        <section className="card">
          {choice('hideDock', 'Ukrywaj Dock', [['never', 'Nigdy'], ['apps', 'W aplikacjach'], ['always', 'Zawsze']], 'Wraca, gdy zjedziesz kursorem do dolnej krawędzi')}
          {toggle('clickMinimizes', 'Klikanie ikony chowa aktywną aplikację', 'Wyłączone: kliknięcie tylko wyciąga okna na wierzch')}
        </section>
        <section className="card">
          {toggle('dockRunning', 'Pokazuj otwarte aplikacje spoza Docka')}
          {toggle('dockDownloads', 'Pokazuj Pobrane')}
          {toggle('dockTrash', 'Pokazuj Kosz')}
        </section>
        <section className="card">
          {toggle('dockDots', 'Kropki pod otwartymi aplikacjami')}
          {toggle('dockLabels', 'Nazwy nad ikonami')}
          {toggle('dockBounce', 'Ikony skaczą przy uruchamianiu')}
        </section>
        <section className="card">
          <div className="row">
            <span>Dodaj program do Docka<small>Ikonę możesz też przeciągnąć z panelu aplikacji</small></span>
            <button className="glass-button" onClick={() => argo.act({ type: 'pickApp' })}>Wybierz plik…</button>
          </div>
        </section>
      </>
    ),
    bar: (
      <>
        <section className="card">
          {toggle('clockDate', 'Data przy zegarze')}
          {toggle('clockSeconds', 'Sekundy na zegarze')}
        </section>
        <section className="card">
          {toggle('volumeHud', 'Zmiana głośności jak w macOS', 'Klawisze głośności pokazują szklany suwak zamiast dymka Windows. Z Shift i Alt krok jest mniejszy.')}
        </section>
        <section className="card">
          {toggle('barMenus', 'Menu aplikacji', 'Plik, Edycja, Widok i pozostałe. Wyłączone: zostaje jabłko i nazwa aplikacji.')}
          {toggle('barNetwork', 'Ikona sieci')}
          {toggle('barSound', 'Ikona dźwięku')}
          {toggle('barSearch', 'Ikona wyszukiwania')}
        </section>
      </>
    ),
    windows: (
      <section className="card">
        {toggle('titleBars', 'Paski okien z trzema przyciskami', 'Działa w oknach ze zwykłym paskiem Windows')}
        {toggle('windowAnimations', 'Okna wpadają do Docka przy minimalizowaniu')}
        {settings.windowAnimations && choice('animationSpeed', 'Szybkość animacji', [['slow', 'Wolna'], ['normal', 'Normalna'], ['fast', 'Szybka']])}
      </section>
    ),
    notifications: (
      <section className="card">
        {toggle('notifications', 'Powiadomienia jak w macOS', 'Baner w rogu zamiast dymka Windows, a lista pod zegarem')}
        {settings.notifications && toggle('doNotDisturb', 'Nie przeszkadzać', 'Bez banerów, powiadomienia trafiają tylko na listę')}
        {settings.notifications && !settings.doNotDisturb && choice('bannerTime', 'Baner znika po', [[3, '3 s'], [5, '5 s'], [10, '10 s'], [20, '20 s']])}
        {settings.notifications && !settings.doNotDisturb && toggle('bannerContent', 'Pokazuj treść w banerach', 'Wyłączone: widać tylko nazwę aplikacji')}
      </section>
    ),
    desktop: (
      <>
        <section className="card">
          {toggle('desktopIcons', 'Ikony na biurku jak w macOS')}
          {settings.desktopIcons && toggle('desktopApps', 'Pokazuj aplikacje', 'Wyłączone: na biurku zostają pliki i foldery, a aplikacje są w Docku')}
        </section>
        {settings.desktopIcons && (
          <section className="card">
            <div className="row">
              <span>Rozmiar ikon</span>
              <Slider label="Rozmiar ikon na biurku" min={49} max={112} value={settings.desktopIconSize} onChange={(v) => patch({ desktopIconSize: Math.round(v) })} />
            </div>
            {choice('desktopSide', 'Układaj ikony od', [['left', 'Lewej'], ['right', 'Prawej']])}
            <div className="row">
              <span>Ułóż ikony od nowa</span>
              <button className="glass-button" onClick={() => argo.act({ type: 'desktopArrange' })}>Uporządkuj</button>
            </div>
          </section>
        )}
      </>
    )
  }

  const index = tabs.findIndex((t) => t.id === tab)
  return (
    <div className={`window${closing ? ' closing' : ''}`}>
      <Silk />
      <aside className="sidebar">
        <h1 className="wordmark"><Logo />argodock</h1>
        <nav style={{ '--index': index } as CSSProperties}>
          <i className="marker" />
          {tabs.map((t) => (
            <button key={t.id} aria-current={t.id === tab ? 'page' : undefined} onClick={() => setTab(t.id)}>
              <Symbol name={t.icon} size={18} />{t.label}
            </button>
          ))}
        </nav>
        <button className="quit" onClick={() => argo.act({ type: 'system', command: 'quit' })}>
          <Symbol name="power" size={18} />Zakończ ArgoDock
        </button>
      </aside>
      <main>
        <header><h2>{tabs[index].label}</h2></header>
        <div className="page" key={tab}>{pages[tab]}</div>
      </main>
      <button className="close" aria-label="Zamknij ustawienia" onClick={close}><Symbol name="close" size={17} /></button>
    </div>
  )
}
