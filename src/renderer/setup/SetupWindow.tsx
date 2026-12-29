import { useEffect, useState } from 'react'
import { setLanguage, t } from '../../shared/i18n'
import type { SetupInfo } from '../../shared/types'
import { Silk } from '../settings/Silk'
import { Logo } from '../ui/Logo'
import { Symbol } from '../ui/symbols'

const setup = window.setup
type Stage = 'start' | 'working' | 'done'

const texts = () => ({
  install: { lead: t('Pasek menu i Dock w stylu macOS dla Windows.', 'A macOS style menu bar and Dock for Windows.'), start: t('Zainstaluj', 'Install'), working: t('Instalowanie', 'Installing'), done: t('ArgoDock jest gotowy', 'ArgoDock is ready') },
  update: { lead: t('Nowa wersja zachowa Twoje ustawienia.', 'The new version will keep your settings.'), start: t('Zaktualizuj', 'Update'), working: t('Aktualizowanie', 'Updating'), done: t('ArgoDock jest aktualny', 'ArgoDock is up to date') },
  uninstall: { lead: t('Pasek zadań Windows wróci na swoje miejsce.', 'The Windows taskbar will come back.'), start: t('Odinstaluj', 'Uninstall'), working: t('Odinstalowywanie', 'Uninstalling'), done: t('ArgoDock został usunięty', 'ArgoDock has been removed') }
})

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
      setLanguage(i.language)
      document.documentElement.lang = i.language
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
      </div>
    )
  }
  if (!info) return null
  const text = texts()[info.mode]
  const removing = info.mode === 'uninstall'
  return (
    <div className={`window setup${closing ? ' closing' : ''}`}>
      <Silk />
      <div className="grip" />
      <h1 className="wordmark"><Logo />argodock</h1>
      <div className="stage" key={stage}>
        {stage === 'start' && (
          <>
            <p className="lead">{text.lead}</p>
            <section className="card">
              {!removing && (
                <div className="row">
                  <span>Folder<small className="path" title={info.target}>{info.target}</small></span>
                  {info.mode === 'install' && (
                    <button className="glass-button" onClick={() => void setup.browse().then((target) => setInfo({ ...info, target }))}>{t('Zmień…', 'Change…')}</button>
                  )}
                </div>
              )}
              <label className="row">
                <span>
                  {removing ? t('Usuń też moje ustawienia', 'Delete my settings too') : t('Dodaj skrót na pulpicie', 'Add a desktop shortcut')}
                  {removing && <small>{t('Przypięte aplikacje, układ biurka i wygląd', 'Pinned apps, desktop layout and appearance')}</small>}
                </span>
                <input type="checkbox" role="switch" className="switch" checked={option} onChange={(e) => setOption(e.target.checked)} />
              </label>
            </section>
            {error && <p className="error" role="alert">{error}</p>}
            <button className="primary" autoFocus onClick={() => void start()}>{error ? t('Spróbuj ponownie', 'Try again') : text.start}</button>
          </>
        )}
        {stage === 'working' && (
          <>
            <p className="lead">{text.working}…</p>
            <div className="progress" role="progressbar" aria-label={text.working} aria-valuenow={Math.round(progress * 100)}>
              <i style={{ transform: `scaleX(${progress})` }} />
            </div>
            <p className="percent">{Math.round(progress * 100)}%</p>
          </>
        )}
        {stage === 'done' && (
          <>
            <p className="lead">{text.done}</p>
            <button className="primary" autoFocus onClick={() => leave(removing ? () => window.close() : setup.open)}>{removing ? t('Zamknij', 'Close') : t('Otwórz ArgoDock', 'Open ArgoDock')}</button>
          </>
        )}
      </div>
      {stage === 'start' && <span className="version">{t('Wersja', 'Version')} {info.version}</span>}
      {stage !== 'working' && (
        <button className="close" aria-label={t('Zamknij', 'Close')} onClick={() => leave(() => window.close())}><Symbol name="close" size={17} /></button>
      )}
    </div>
  )
}
