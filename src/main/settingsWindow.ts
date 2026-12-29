/** Okno ustawień. W odróżnieniu od paska i Docka to zwykłe okno: można je przesuwać i zasłaniać. */
import { BrowserWindow, screen, type WebContents } from 'electron'
import { join } from 'node:path'
import { t } from '../shared/i18n'
import { config, saveConfig } from './config'
import * as win32 from './win32'
import { displayFor } from './windows'

const WIDTH = 880
const HEIGHT = 660

let window: BrowserWindow | null = null

export function openSettings(sender?: WebContents): void {
  if (window) {
    window.show()
    win32.activateWindow(Number(window.getNativeWindowHandle().readBigInt64LE(0)))
    return
  }
  const { workArea } = (sender && displayFor(sender)) ?? screen.getPrimaryDisplay()
  const bounds = {
    x: Math.round(workArea.x + (workArea.width - WIDTH) / 2),
    y: Math.round(workArea.y + Math.max(0, (workArea.height - HEIGHT) * 0.42)),
    width: WIDTH,
    height: HEIGHT
  }
  const created = new BrowserWindow({
    ...bounds,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    hasShadow: false,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    title: t('Ustawienia ArgoDock', 'ArgoDock Settings'),
    webPreferences: { preload: join(__dirname, '../preload/index.cjs'), sandbox: true }
  })
  window = created
  created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  created.webContents.on('will-navigate', (e) => e.preventDefault())
  created.on('page-title-updated', (e) => e.preventDefault())
  created.once('ready-to-show', () => {
    // Drugi raz po utworzeniu: monitory o różnym skalowaniu potrafią przekłamać rozmiar startowy.
    created.setBounds(bounds)
    created.show()
    win32.activateWindow(Number(created.getNativeWindowHandle().readBigInt64LE(0)))
  })
  created.on('closed', () => {
    window = null
    if (!config.firstRun) return
    config.firstRun = false
    saveConfig()
  })
  const dev = process.env.ELECTRON_RENDERER_URL
  if (dev) void created.loadURL(`${dev}/settings.html`)
  else void created.loadFile(join(__dirname, '../renderer/settings.html'))
}

export function sendToSettings(channel: string, value: unknown): void {
  window?.webContents.send(channel, value)
}
