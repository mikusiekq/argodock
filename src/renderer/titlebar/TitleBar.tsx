import { useEffect, useRef, useState } from 'react'
import { setLanguage, t } from '../../shared/i18n'
import type { TitleBarState } from '../../shared/types'

const argo = window.argo

export function TitleBar() {
  const [state, setState] = useState<TitleBarState | null>(null)
  const press = useRef<{ x: number; y: number } | null>(null)
  useEffect(() => argo.onTitleBar(setState), [])
  if (!state) return null
  setLanguage(state.language)

  const light = (op: 'close' | 'minimize' | 'maximize', label: string, enabled: boolean, path: string) => (
    <button className={`light ${op}`} disabled={!enabled} aria-label={label} title={label} onClick={() => argo.titleBar(op)}>
      <svg viewBox="0 0 14 14" aria-hidden><path d={path} /></svg>
    </button>
  )
  return (
    <div
      className={`title-bar${state.dark ? ' dark' : ''}${state.active ? '' : ' inactive'}${state.maximized ? ' maximized' : ''}`}
      onMouseDown={(e) => {
        if (e.button !== 0 || (e.target as Element).closest('.lights')) return
        if (e.detail === 2) return state.canMaximize ? argo.titleBar('maximize') : undefined
        argo.titleBar('focus')
        press.current = { x: e.screenX, y: e.screenY }
      }}
      onMouseMove={(e) => {
        const p = press.current
        if (!p || !(e.buttons & 1)) return
        if (Math.hypot(e.screenX - p.x, e.screenY - p.y) < 3) return
        press.current = null
        argo.titleBar('drag')
      }}
      onMouseUp={() => { press.current = null }}
      onContextMenu={(e) => { e.preventDefault(); argo.titleBar('menu') }}
    >
      <div className="lights">
        {light('close', t('Zamknij', 'Close'), state.canClose, 'M4.300 4.300l5.400 5.400M9.700 4.300 4.300 9.700')}
        {light('minimize', t('Minimalizuj', 'Minimize'), state.canMinimize, 'M3.600 7h6.800')}
        {light('maximize', state.maximized ? t('Przywróć', 'Restore') : t('Maksymalizuj', 'Maximize'), state.canMaximize, 'M7 3.600v6.800M3.600 7h6.800')}
      </div>
      <span className="title">{state.title}</span>
    </div>
  )
}
