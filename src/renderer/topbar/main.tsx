import { createRoot } from 'react-dom/client'
import { GlassStage } from '../glass/Glass'
import { useAppState } from '../ui/hooks'
import '../ui/base.css'
import './topbar.css'
import { TopBar } from './TopBar'

function App() {
  const state = useAppState()
  return state && <TopBar state={state} />
}

createRoot(document.getElementById('root')!).render(
  <GlassStage>
    <App />
  </GlassStage>
)
