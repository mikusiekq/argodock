import { useEffect, useState } from 'react'
import type { SetupInfo } from '../../shared/types'
import { Silk } from '../settings/Silk'
import { Logo } from '../ui/Logo'
import { Symbol } from '../ui/symbols'

const setup = window.setup
type Stage = 'start' | 'working' | 'done'

const texts = {
  install: { lead: 'Pasek menu i Dock w stylu macOS dla Windows.', start: 'Zainstaluj', working: 'Instalowanie', done: 'ArgoDock jest gotowy' },
  update: { lead: 'Nowa wersja zachowa Twoje ustawienia.', start: 'Zaktualizuj', working: 'Aktualizowanie', done: 'ArgoDock jest aktualny' },
  uninstall: { lead: 'Pasek zadań Windows wróci na swoje miejsce.', start: 'Odinstaluj', working: 'Odinstalowywanie', done: 'ArgoDock został usunięty' }
}

export function SetupWindow() {
  const [info, setInfo] = useState<SetupInfo | null>(null)
  const [stage, setStage] = useState<Stage>('start')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [option, setOption] = useState(false)
  const [closing, setClosing] = useState(false)
  // Ten sam widok, sfotografowany podczas budowania, jest obrazkiem na czas rozpakowywania.
  const splash = location.hash === '#splash'

  useEffect(() => {
    void setup.info().then((i) => {
      setInfo(i)
      if (i.auto) void start(true)
    })
    return setup.onProgress(setProgress)
  }, [])

  const leave = (then: () => void): void => {
    setClosing(true)
    setTimeout(then, 170)
  }
  const start = async (auto = false): Promise<void> => {
    setError('')
    setProgress(0)
    setStage('working')
    const result = await setup.start({ desktop: option, settings: option })
    if (result.error) {
      setError(result.error)
      setStage('start')
      return
    }
    // Chwila na dojechanie paska do końca.
    setTimeout(() => (auto ? leave(setup.open) : setStage('done')), 450)
  }

  if (splash) {
    return (
      <div className="window setup splash">
        <Silk />
        <h1 className="wordmark"><Logo />argodock</h1>
        <p className="lead">Przygotowywanie instalatora…</p>
      </div>
    )
  }
  if (!info) return null
  const t = texts[info.mode]
  const removing = info.mode === 'uninstall'
  return (
    <div className={`window setup${closing ? ' closing' : ''}`}>
      <Silk />
      <div className="grip" />
      <h1 className="wordmark"><Logo />argodock</h1>
      <div className="stage" key={stage}>
        {stage === 'start' && (
          <>
            <p className="lead">{t.lead}</p>
            <section className="card">
              {!removing && (
                <div className="row">
                  <span>Folder<small className="path" title={info.target}>{info.target}</small></span>
                  {info.mode === 'install' && (
                    <button className="glass-button" onClick={() => void setup.browse().then((target) => setInfo({ ...info, target }))}>Zmień…</button>
                  )}
                </div>
              )}
              <label className="row">
                <span>
                  {removing ? 'Usuń też moje ustawienia' : 'Dodaj skrót na pulpicie'}
                  {removing && <small>Przypięte aplikacje, układ biurka i wygląd</small>}
                </span>
                <input type="checkbox" role="switch" className="switch" checked={option} onChange={(e) => setOption(e.target.checked)} />
              </label>
            </section>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" autoFocus onClick={() => void start()}>{error ? 'Spróbuj ponownie' : t.start}</button>
          </>
        )}
        {stage === 'working' && (
          <>
            <p className="lead">{t.working}…</p>
            <div className="progress" role="progressbar" aria-label={t.working} aria-valuenow={Math.round(progress * 100)}>
              <i style={{ transform: `scaleX(${progress})` }} />
            </div>
            <p className="percent">{Math.round(progress * 100)}%</p>
          </>
        )}
        {stage === 'done' && (
          <>
            <p className="lead">{t.done}</p>
            <button className="primary" autoFocus onClick={() => leave(removing ? () => window.close() : setup.open)}>{removing ? 'Zamknij' : 'Otwórz ArgoDock'}</button>
          </>
        )}
      </div>
      {stage === 'start' && <span className="version">Wersja {info.version}</span>}
      {stage !== 'working' && (
        <button className="close" aria-label="Zamknij" onClick={() => leave(() => window.close())}><Symbol name="close" size={17} /></button>
      )}
    </div>
  )
}
