import { createRoot } from 'react-dom/client'
import '../ui/base.css'
import './setup.css'
import { SetupWindow } from './SetupWindow'

createRoot(document.getElementById('root')!).render(<SetupWindow />)
