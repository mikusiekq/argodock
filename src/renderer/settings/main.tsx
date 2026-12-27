import { createRoot } from 'react-dom/client'
import '../ui/base.css'
import './settings.css'
import { useAppState } from '../ui/hooks'
import { SettingsWindow } from './SettingsWindow'

function App() {
  const state = useAppState()
  return state && <SettingsWindow state={state} />
}

createRoot(document.getElementById('root')!).render(<App />)
