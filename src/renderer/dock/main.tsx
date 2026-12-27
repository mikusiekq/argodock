import { createRoot } from 'react-dom/client'
import { GlassStage } from '../glass/Glass'
import { useAppState } from '../ui/hooks'
import '../ui/base.css'
import './dock.css'
import { Dock } from './Dock'

function App() {
  const state = useAppState()
  return state && <Dock state={state} />
}

createRoot(document.getElementById('root')!).render(
  <GlassStage>
    <App />
  </GlassStage>
)
