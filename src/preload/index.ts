import { contextBridge, ipcRenderer, webUtils } from 'electron'
import type { Bridge, SetupBridge } from '../shared/types'

function on<T>(channel: string, cb: (value: T) => void): () => void {
  const listener = (_: unknown, value: T): void => cb(value)
  ipcRenderer.on(channel, listener)
  return () => ipcRenderer.off(channel, listener)
}

const bridge: Bridge = {
  getState: () => ipcRenderer.invoke('state'),
  onState: (cb) => on('state', cb),
  act: (action) => ipcRenderer.send('act', action),
  icon: (id) => ipcRenderer.invoke('icon', id),
  installedApps: () => ipcRenderer.invoke('installed'),
  glassSource: () => ipcRenderer.invoke('glass-source'),
  onGlassChanged: (cb) => on('glass-changed', cb),
  onVisible: (cb) => on('visible', cb),
  onNotifications: (cb) => {
    void ipcRenderer.invoke('notifications').then(cb)
    return on('notifications', cb)
  },
  onBanner: (cb) => on('banner', cb),
  onVolume: (cb) => on('volume', cb),
  onTitleBar: (cb) => on('titlebar', cb),
  titleBar: (op) => ipcRenderer.send('titlebar', op),
  onGenieLoad: (cb) => on('genie-load', cb),
  onGeniePlay: (cb) => on('genie-play', cb),
  genieReady: (hwnd) => ipcRenderer.send('genie-ready', hwnd),
  genieDone: (hwnd) => ipcRenderer.send('genie-done', hwnd),
  onDesktop: (cb) => {
    void ipcRenderer.invoke('desktop').then(cb)
    return on('desktop', cb)
  },
  onCovered: (cb) => {
    void ipcRenderer.invoke('covered').then(cb)
    return on('covered', cb)
  },
  interactive: (value) => ipcRenderer.send('interactive', value),
  popup: (value) => ipcRenderer.send('popup', value),
  keyboard: (value) => ipcRenderer.send('keyboard', value),
  onCursor: (cb) => on('cursor', cb),
  onDismiss: (cb) => on('dismiss', cb),
  onSummon: (cb) => on('summon', cb),
  pathForFile: (file) => webUtils.getPathForFile(file)
}

const setup: SetupBridge = {
  info: () => ipcRenderer.invoke('setup-info'),
  browse: () => ipcRenderer.invoke('setup-browse'),
  start: (options) => ipcRenderer.invoke('setup-start', options),
  onProgress: (cb) => on('setup-progress', cb),
  open: () => ipcRenderer.send('setup-open')
}

contextBridge.exposeInMainWorld('argo', bridge)
contextBridge.exposeInMainWorld('setup', setup)
