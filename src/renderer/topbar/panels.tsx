import { useEffect, useState, type CSSProperties } from 'react'
import { locale, t } from '../../shared/i18n'
import type { AppState } from '../../shared/types'
import { Glass, material, useGlassRenderer } from '../glass/Glass'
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
            <span><b>{t('Sieć', 'Network')}</b><small>{online ? t('Połączono', 'Connected') : t('Brak połączenia', 'Not connected')}</small></span>
          </button>
          <div className="tile media">
            <button aria-label={t('Poprzedni utwór', 'Previous track')} onClick={media(0xb1)}><Glyph name="previous" /></button>
            <button aria-label={t('Odtwarzaj lub wstrzymaj', 'Play or pause')} onClick={media(0xb3)}><Glyph name="play" size={21} /></button>
            <button aria-label={t('Następny utwór', 'Next track')} onClick={media(0xb0)}><Glyph name="next" /></button>
          </div>
          <div className="rounds">
            {round('bluetooth', 'Bluetooth', go('bluetooth'))}
            {round('contrast', t('Tryb ciemny', 'Dark mode'), () => argo.act({ type: 'toggleDark' }), dark)}
            {round('camera', t('Zrzut ekranu', 'Screenshot'), go('screenshot'))}
            {round('moon', t('Nie przeszkadzać', 'Do Not Disturb'), () => argo.act({ type: 'settings', patch: { doNotDisturb: !state.settings.doNotDisturb } }), state.settings.doNotDisturb)}
          </div>
        </>
      )}
      {volume && (
        <div className="tile sound">
          <b>{t('Dźwięk', 'Sound')}</b>
          <Slider label={t('Głośność', 'Volume')} min={0} max={1} value={volume.muted ? 0 : volume.level} onChange={(level) => argo.act({ type: 'volume', level })}>
            <Speaker level={volume.level} muted={volume.muted} size={18} />
          </Slider>
        </div>
      )}
      {compact && <button className="menu-item" onClick={go('sound')}>{t('Ustawienia dźwięku…', 'Sound Settings…')}</button>}
    </Glass>
  )
}

/** Wskaźnik po naciśnięciu klawisza głośności. Znika sam, a kursor go zatrzymuje, żeby dało się przesunąć suwak. */
export function VolumeHud({ state }: { state: AppState }) {
  const [shown, setShown] = useState(0)
  const [hover, setHover] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const renderer = useGlassRenderer()
  useEffect(() => argo.onVolume(() => {
    setLeaving(false)
    setShown((n) => n + 1)
  }), [])
  useEffect(() => {
    if (!shown || hover || leaving) return
    const timer = setTimeout(() => setLeaving(true), 1500)
    return () => clearTimeout(timer)
  }, [shown, hover, leaving])
  useEffect(() => {
    if (!shown) return
    renderer?.animate(450)
    if (!leaving) return
    const timer = setTimeout(() => {
      setShown(0)
      setLeaving(false)
      setHover(false)
    }, 220)
    return () => clearTimeout(timer)
  }, [leaving, !shown])

  const { volume } = state
  if (!shown || !volume) return null
  const level = volume.muted ? 0 : volume.level
  return (
    <Glass
      glass={{ ...material('menu', state.dark), radius: 24 }}
      className={`volume-hud${leaving ? ' leaving' : ''}`}
      data-hit
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <b>{t('Dźwięk', 'Sound')}</b>
      <div role="status" aria-label={volume.muted ? t('Wyciszono', 'Muted') : t(`Głośność ${Math.round(level * 100)}%`, `Volume ${Math.round(level * 100)}%`)}>
        <Speaker level={0.1} muted={volume.muted} size={17} />
        <Slider label={t('Głośność', 'Volume')} min={0} max={1} value={level} onChange={(v) => argo.act({ type: 'volume', level: v })} />
        <Speaker level={1} size={19} />
      </div>
    </Glass>
  )
}

export function CalendarPanel({ now, dark, style, close }: { now: Date; dark: boolean; style: CSSProperties; close: () => void }) {
  const [offset, setOffset] = useState(0)
  const month = new Date(now.getFullYear(), now.getMonth() + offset, 1)
  // W Stanach tydzień zaczyna się od niedzieli.
  const firstDay = locale() === 'en-US' ? 0 : 1
  const lead = (month.getDay() - firstDay + 7) % 7
  const days = Array.from({ length: 42 }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i - lead + 1))
  const title = month.toLocaleDateString(locale(), { month: 'long', year: 'numeric' })
  return (
    <Glass glass={{ ...material('menu', dark), radius: 26 }} className="panel calendar from-top" style={style} data-hit data-popup>
      <NotificationList close={close} />
      <div className="calendar-today">
        <span>{now.toLocaleDateString(locale(), { weekday: 'long' })}</span>
        <strong>{now.toLocaleDateString(locale(), { day: 'numeric', month: 'long' })}</strong>
      </div>
      <header>
        <button className="calendar-title" onClick={() => setOffset(0)} title={t('Wróć do bieżącego miesiąca', 'Back to this month')}>{title}</button>
        <button className="icon-button" aria-label={t('Poprzedni miesiąc', 'Previous month')} onClick={() => setOffset(offset - 1)}><Symbol name="chevronLeft" size={14} /></button>
        <button className="icon-button" aria-label={t('Następny miesiąc', 'Next month')} onClick={() => setOffset(offset + 1)}><Symbol name="chevronRight" size={14} /></button>
      </header>
      <div className="calendar-grid">
        {days.slice(0, 7).map((d) => (
          <span key={d.getDay()} className="weekday">{t(['nd', 'pn', 'wt', 'śr', 'cz', 'pt', 'so'][d.getDay()], ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'][d.getDay()])}</span>
        ))}
        {days.map((d) => (
          <span
            key={d.toISOString()}
            className={`${d.getMonth() !== month.getMonth() ? 'outside' : ''}${d.toDateString() === now.toDateString() ? ' today' : ''}`}
          >
            {d.getDate()}
          </span>
        ))}
      </div>
      <button className="menu-item" onClick={() => { close(); argo.act({ type: 'system', command: 'date' }) }}>{t('Ustawienia daty i godziny…', 'Date & Time Settings…')}</button>
    </Glass>
  )
}
