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

  const pages: Record<Tab, ReactNode> = {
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
          <div className="row">
            <span>Ukrywaj Dock<small>Wraca, gdy zjedziesz kursorem do dolnej krawędzi</small></span>
            <div className="segments" role="radiogroup" aria-label="Ukrywaj Dock">
              {([['never', 'Nigdy'], ['apps', 'W aplikacjach'], ['always', 'Zawsze']] as const).map(([value, label]) => (
                <button key={value} role="radio" aria-checked={settings.hideDock === value} onClick={() => patch({ hideDock: value })}>{label}</button>
              ))}
            </div>
          </div>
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
      <section className="card">
        {toggle('barBackground', 'Szklane tło paska')}
        {toggle('liveGlass', 'Szkło na żywo', 'Szkło załamuje okna pod spodem, a nie tylko tapetę. Pasek i Dock znikną wtedy ze zrzutów ekranu.')}
      </section>
    ),
    windows: (
      <section className="card">
        {toggle('titleBars', 'Paski okien z trzema przyciskami', 'Działa w oknach ze zwykłym paskiem Windows')}
        {toggle('windowAnimations', 'Okna wpadają do Docka przy minimalizowaniu')}
      </section>
    ),
    notifications: (
      <section className="card">
        {toggle('notifications', 'Powiadomienia jak w macOS', 'Baner w rogu zamiast dymka Windows, a lista pod zegarem')}
        {settings.notifications && toggle('doNotDisturb', 'Nie przeszkadzać', 'Bez banerów, powiadomienia trafiają tylko na listę')}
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
