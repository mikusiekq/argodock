import { createRoot } from 'react-dom/client'
import '../ui/base.css'
import './titlebar.css'
import { TitleBar } from './TitleBar'

createRoot(document.getElementById('root')!).render(<TitleBar />)
