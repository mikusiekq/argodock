import { createRoot } from 'react-dom/client'
import { GlassStage } from '../glass/Glass'
import { useAppState } from '../ui/hooks'
import '../ui/base.css'
import './desktop.css'
import { Desktop } from './Desktop'

function App() {
  const state = useAppState()
  return state && <Desktop state={state} />
}

createRoot(document.getElementById('root')!).render(
  <GlassStage>
    <App />
  </GlassStage>
)
