import { useState, type CSSProperties } from 'react'
import type { AppState } from '../../shared/types'
import { Glass, material } from '../glass/Glass'
import { argo } from '../ui/hooks'
import { Slider } from '../ui/Slider'
import { NotificationList } from './Notifications'
import { Glyph, Speaker, Symbol, Wifi, type SymbolName } from '../ui/symbols'

export function ControlCenter({ state, online, compact, style, close }: {
  state: AppState
  online: boolean
  compact: boolean
  style: CSSProperties
  close: () => void
}) {
  const { volume, dark } = state
  const go = (command: 'network' | 'bluetooth' | 'screenshot' | 'sound') => (): void => {
    close()
    argo.act({ type: 'system', command })
  }
  const media = (code: number) => (): void => argo.act({ type: 'keys', codes: [code] })
  const round = (icon: SymbolName, label: string, run: () => void, on = false) => (
    <button className={`round${on ? ' on' : ''}`} aria-label={label} title={label} onClick={run}><Symbol name={icon} size={20} /></button>
  )
  return (
    <Glass glass={{ ...material('menu', dark), radius: 26 }} className={`panel control from-top${compact ? ' compact' : ''}`} style={style} data-hit data-popup>
      {!compact && (
        <>
          <button className="tile network" onClick={go('network')}>
            <span className={`tile-icon${online ? ' on' : ''}`}><Wifi off={!online} size={19} /></span>
            <span><b>Sieć</b><small>{online ? 'Połączono' : 'Brak połączenia'}</small></span>
          </button>
          <div className="tile media">
            <button aria-label="Poprzedni utwór" onClick={media(0xb1)}><Glyph name="previous" /></button>
            <button aria-label="Odtwarzaj lub wstrzymaj" onClick={media(0xb3)}><Glyph name="play" size={21} /></button>
            <button aria-label="Następny utwór" onClick={media(0xb0)}><Glyph name="next" /></button>
          </div>
          <div className="rounds">
            {round('bluetooth', 'Bluetooth', go('bluetooth'))}
            {round('contrast', 'Tryb ciemny', () => argo.act({ type: 'toggleDark' }), dark)}
            {round('camera', 'Zrzut ekranu', go('screenshot'))}
            {round('moon', 'Nie przeszkadzać', () => argo.act({ type: 'settings', patch: { doNotDisturb: !state.settings.doNotDisturb } }), state.settings.doNotDisturb)}
          </div>
        </>
      )}
      {volume && (
        <div className="tile sound">
          <b>Dźwięk</b>
          <Slider label="Głośność" min={0} max={1} value={volume.muted ? 0 : volume.level} onChange={(level) => argo.act({ type: 'volume', level })}>
            <Speaker level={volume.level} muted={volume.muted} size={18} />
          </Slider>
        </div>
      )}
      {compact && <button className="menu-item" onClick={go('sound')}>Ustawienia dźwięku…</button>}
    </Glass>
  )
}

export function CalendarPanel({ now, dark, style, close }: { now: Date; dark: boolean; style: CSSProperties; close: () => void }) {
  const [offset, setOffset] = useState(0)
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  const lead = (month.getDay() + 6) % 7
  const days = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - lead + 1))
  const title = month.toLocaleDateString('pl', { month: 'long', year: 'numeric' })
  return (
    <Glass glass={{ ...material('menu', dark), radius: 26 }} className="panel calendar from-top" style={style} data-hit data-popup>
      <NotificationList close={close} />
      <div className="calendar-today">
        <span>{now.toLocaleDateString('pl', { weekday: 'long' })}</span>
        <strong>{now.toLocaleDateString('pl', { day: 'numeric', month: 'long' })}</strong>
      </div>
      <header>
        <button className="calendar-title" onClick={() => setOffset(0)} title="Wróć do bieżącego miesiąca">{title}</button>
        <button className="icon-button" aria-label="Poprzedni miesiąc" onClick={() => setOffset(offset - 1)}><Symbol name="chevronLeft" size={14} /></button>
        <button className="icon-button" aria-label="Następny miesiąc" onClick={() => setOffset(offset + 1)}><Symbol name="chevronRight" size={14} /></button>
      </header>
      <div className="calendar-grid">
        {['pn', 'wt', 'śr', 'cz', 'pt', 'so', 'nd'].map((d) => <span key={d} className="weekday">{d}</span>)}
        {days.map((d) => (
          <span
            key={d.toISOString()}
            className={`${d.getMonth() !== month.getMonth() ? 'outside' : ''}${d.toDateString() === now.toDateString() ? ' today' : ''}`}
          >
            {d.getDate()}
          </span>
        ))}
      </div>
      <button className="menu-item" onClick={() => { close(); argo.act({ type: 'system', command: 'date' }) }}>Ustawienia daty i godziny…</button>
    </Glass>
  )
}
