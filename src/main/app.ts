import { app, dialog, ipcMain, nativeTheme, powerMonitor, screen, shell } from 'electron'
import { execFile } from 'node:child_process'
import { language, t } from '../shared/i18n'
import {
  DOWNLOADS, FINDER, LAUNCHER, TRASH,
  type Action, type AppState, type DockApp, type Folder, type RunningApp, type SystemCommand, type TitleBarOp
} from '../shared/types'
import * as apps from './apps'
import { config, defaultSettings, saveConfig } from './config'
import * as desktop from './desktop'
import * as genie from './genie'
import { applyLanguage } from './language'
import * as notes from './notifications'
import { openSettings, sendToSettings } from './settingsWindow'
import * as bars from './titlebars'
import { checkUpdate, installUpdate, startUpdater, updateState } from './updater'
import * as panels from './windows'
import * as win32 from './win32'
import { captureVolumeKeys, captureWinKey, startWinKey, stopWinKey, type VolumeKey } from './winkey'

// Chromium usypia okna, które uzna za zasłonięte, na przykład przy blokadzie ekranu. Nasze przestawały potem przyjmować kliknięcia.
app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion')

// Drugie uruchomienie tylko przekazuje polecenie pierwszemu. Wychodzi od razu, bez sprzątania po pasku zadań.
if (!app.requestSingleInstanceLock() || process.argv.includes('--quit')) app.exit()
else void app.whenReady().then(start)
app.on('second-instance', (_e, argv) => (argv.includes('--quit') ? app.quit() : openSettings()))

let running: RunningApp[] = []
let active: { id: string; name: string } = { id: FINDER, name: 'Finder' }
let activeHwnd = 0
let trashFull = false
let volume = win32.getVolume()
let battery = win32.battery()
let lastSent = ''
const timers: NodeJS.Timeout[] = []

function state(): AppState {
  return {
    settings: config.settings,
    pinned: config.pinned ?? [],
    running,
    active,
    trashFull,
    volume,
    battery,
    dark: nativeTheme.shouldUseDarkColors,
    language: language(),
    firstRun: config.firstRun,
    suggested: suggestions(),
    version: app.getVersion(),
    update: updateState()
  }
}

function suggestions(): string[] {
  const used = Object.entries(config.launches).sort((a, b) => b[1] - a[1]).map(([id]) => id)
  return [...new Set([...used, ...running.map((a) => a.id), ...(config.pinned ?? []).map((a) => a.id)])].slice(0, 12)
}

function pollNotes(): void {
  const { notifications, doNotDisturb } = config.settings
  if (!notifications) return
  win32.muteToasts(true)
  const fresh = notes.pollNotifications()
  if (!fresh.length) return
  panels.broadcast('notifications', notes.notifications())
  if (!doNotDisturb) for (const item of fresh.slice(-3)) panels.sendBanner(item)
}

const UPDATE_NOTE = -1
const OWN_ICON = 'argodock'

function announceUpdate(version: string): void {
  const item = {
    id: UPDATE_NOTE, appId: OWN_ICON, app: 'ArgoDock', title: t(`ArgoDock ${version} jest gotowy`, `ArgoDock ${version} is ready`),
    body: t('Kliknij, aby zaktualizować. Dock zniknie na chwilę i sam wróci.', 'Click to update. The Dock will disappear for a moment and come back.'), time: Date.now()
  }
  notes.addOwn(item)
  panels.broadcast('notifications', notes.notifications())
  if (!config.settings.doNotDisturb) panels.sendBanner(item)
}

function openNote(id: number): void {
  if (id === UPDATE_NOTE) {
    notes.dismiss(id)
    return void installUpdate()
  }
  const link = notes.linkOf(id)
  const aumid = notes.appOf(id)
  notes.dismiss(id)
  if (link) return void shell.openExternal(link)
  if (!aumid) return
  if (/SystemToast/i.test(aumid)) return void shell.openExternal('ms-settings:')
  const target = apps.byAumid(aumid) ?? running.find((a) => a.aumid === aumid)
  if (!target) return
  const windows = running.find((a) => a.id === target.id)?.windows
  if (windows?.length) genie.activate(windows[0].hwnd)
  else apps.launch(target)
}

function publish(): void {
  const next = state()
  const key = JSON.stringify(next)
  if (key === lastSent) return
  lastSent = key
  panels.broadcast('state', next)
  sendToSettings('state', next)
}

function poll(): void {
  const fg = win32.foreground()
  // Gdy fokus ma nasze własne okno, w pasku zostaje poprzednia aplikacja.
  if (!fg.own && fg.hwnd) activeHwnd = fg.desktop ? 0 : fg.hwnd
  const windows = win32.listWindows()
  const result = apps.runningApps(windows, activeHwnd)
  running = result.running
  if (result.active) active = { id: result.active.id, name: result.active.name }
  else if (activeHwnd === 0) active = { id: FINDER, name: 'Finder' }
  panels.updateFullscreen(fg)
  panels.keepInPlace()
  const items = new Set([...(config.pinned ?? []), ...running].map((a) => a.id)).size + 4
  panels.updateCovered(windows, items)
  bars.syncTitleBars(windows, config.settings.titleBars, nativeTheme.shouldUseDarkColors)
  captureWinKey(config.settings.winKey && panels.canSummon())
  captureVolumeKeys(config.settings.volumeHud && volume !== null && panels.canShowVolume())
  if (config.settings.hideTaskbar) win32.showTaskbars(false)
  if (config.settings.desktopIcons) win32.showNativeDesktopIcons(false)
  publish()
}

let lastForeground = 0
/** Nowe okno prawie zawsze wychodzi na wierzch, więc wtedy nie czekamy na zwykłe odświeżenie. */
function watchForeground(): void {
  const hwnd = win32.foregroundHandle()
  if (!hwnd || hwnd === lastForeground) return
  lastForeground = hwnd
  poll()
}

function slowPoll(): void {
  volume = win32.getVolume()
  battery = win32.battery()
  panels.watchWallpaper()
  win32.countRecycleBin((count) => {
    trashFull = count > 0
    publish()
  })
}

/** Szesnaście kroków od ciszy do pełnej głośności, tak jak na klawiaturze Maca. */
function volumeKey({ volume: key, fine }: VolumeKey): void {
  const now = win32.getVolume()
  if (!now) return
  if (key === 'mute') win32.setMuted(!now.muted)
  else {
    const steps = fine ? 64 : 16
    // Karta dźwiękowa zaokrągla poziom, stąd mały zapas przy szukaniu sąsiedniego kroku.
    const step = key === 'up' ? Math.floor(now.level * steps + 0.1) + 1 : Math.ceil(now.level * steps - 0.1) - 1
    win32.setVolume(step / steps)
  }
  volume = win32.getVolume()
  publish()
  panels.showVolume()
}

/** Przejmuje albo oddaje systemowy pasek zadań. */
function applyTaskbar(): void {
  const { hideTaskbar } = config.settings
  if (hideTaskbar && !config.taskbarTaken) {
    // Jeśli użytkownik sam miał autoukrywanie, nie ruszamy go ani teraz, ani przy wyjściu.
    if (!win32.taskbarAutoHide()) {
      config.taskbarTaken = true
      saveConfig()
      win32.setTaskbarAutoHide(true)
    }
  }
  if (hideTaskbar) win32.showTaskbars(false)
  else restoreTaskbar()
}

function restoreTaskbar(): void {
  // Najpierw autoukrywanie: jego wyłączenie potrafi ponownie schować już pokazany pasek.
  if (config.taskbarTaken) {
    win32.setTaskbarAutoHide(false)
    config.taskbarTaken = false
    saveConfig()
  }
  win32.showTaskbars(true)
}

let syncTimer: NodeJS.Timeout | undefined
function scheduleSync(delay = 250): void {
  clearTimeout(syncTimer)
  syncTimer = setTimeout(panels.syncWindows, delay)
}

async function start(): Promise<void> {
  applyLanguage(config.settings.language)
  nativeTheme.themeSource = config.settings.theme
  registerIpc()
  apps.scanInstalled()
  if (!config.pinned) {
    config.pinned = await apps.defaultPins()
    saveConfig()
  }
  desktop.watchDesktop(sendDesktop)
  applyTaskbar()
  poll()
  panels.syncWindows()
  slowPoll()
  pollNotes()
  timers.push(setInterval(poll, 300), setInterval(slowPoll, 5000), setInterval(pollNotes, 500), setInterval(panels.watchCursor, 15))
  timers.push(startUpdater(publish, announceUpdate))

  timers.push(setInterval(watchForeground, 40))
  startWinKey(panels.summonAtCursor, volumeKey)

  genie.startGenie((hwnd) => running.find((a) => a.windows.some((w) => w.hwnd === hwnd))?.id)

  if (config.firstRun) openSettings()

  screen.on('display-added', () => scheduleSync())
  screen.on('display-removed', () => scheduleSync())
  screen.on('display-metrics-changed', (_e, _d, changed) => {
    // Sama zmiana obszaru roboczego to zwykle skutek naszej rezerwacji miejsca.
    if (changed.some((c) => c !== 'workArea')) scheduleSync()
  })
  nativeTheme.on('updated', publish)
  powerMonitor.on('resume', () => scheduleSync(1500))
}

// Bez tego awaria zostawiłaby użytkownika bez paska zadań.
process.on('uncaughtException', (error) => {
  console.error(error)
  stopWinKey()
  genie.stopGenie()
  win32.showNativeDesktopIcons(true)
  win32.muteToasts(false)
  if (config.settings.hideTaskbar) restoreTaskbar()
  panels.releaseAll()
  dialog.showErrorBox(t('ArgoDock przestał działać', 'ArgoDock stopped working'), String(error.stack ?? error))
  app.exit(1)
})

app.on('window-all-closed', () => {
  // Okna znikają też przy odłączaniu monitora, więc nie jest to sygnał do wyjścia.
})
let quitting = false
app.on('will-quit', (event) => {
  if (quitting) return
  quitting = true
  event.preventDefault()
  timers.forEach(clearInterval)
  stopWinKey()
  genie.stopGenie()
  panels.releaseAll()
  win32.showNativeDesktopIcons(true)
  win32.muteToasts(false)
  if (!config.settings.hideTaskbar) return app.exit()
  restoreTaskbar()
  // Eksplorator reaguje z opóźnieniem, więc przed wyjściem upewniamy się, że pasek naprawdę wrócił.
  setTimeout(() => {
    win32.showTaskbars(true)
    app.exit()
  }, 400)
})

// ---------------------------------------------------------------- akcje

function openApp(id: string): void {
  if (id === LAUNCHER) return
  if (id === TRASH) return apps.explorer('shell:RecycleBinFolder')
  if (id === DOWNLOADS) return void shell.openPath(app.getPath('downloads'))
  const windows = running.find((a) => a.id === id)?.windows
  if (!windows?.length) return launchNew(id)
  if (config.settings.clickMinimizes && windows.some((w) => w.hwnd === activeHwnd)) {
    // Animujemy okno na wierzchu, pozostałe chowają się razem z nim.
    void genie.minimize(activeHwnd)
    for (const w of windows) if (w.hwnd !== activeHwnd) win32.minimizeWindow(w.hwnd)
    return
  }
  const visible = windows.filter((w) => !w.minimized)
  if (visible.length) for (const w of visible) win32.activateWindow(w.hwnd)
  else genie.activate(windows[0].hwnd)
}

function launchNew(id: string): void {
  const target = id === FINDER ? { id, name: 'Finder' } : apps.lookup(id, running)
  if (!target) return
  config.launches[id] = (config.launches[id] ?? 0) + 1
  saveConfig()
  apps.launch(target)
}

function pin(target: DockApp, index = config.pinned!.length): void {
  if (config.pinned!.some((a) => a.id === target.id)) return
  const { id, name, aumid, path, exe } = target
  config.pinned!.splice(index, 0, { id, name, aumid, path, exe })
  saveConfig()
}

async function confirm(message: string, detail: string, button: string): Promise<boolean> {
  const { response } = await dialog.showMessageBox({
    type: 'question', message, detail, buttons: [button, t('Anuluj', 'Cancel')], defaultId: 0, cancelId: 1, noLink: true
  })
  return response === 0
}

const uri = (target: string) => (): void => void shell.openExternal(target)
const run = (file: string, ...args: string[]) => (): void => void execFile(file, args)

const system: Record<SystemCommand, () => void | Promise<void>> = {
  about: uri('ms-settings:about'),
  settings: uri('ms-settings:'),
  store: uri('ms-windows-store:'),
  network: uri('ms-settings:network'),
  bluetooth: uri('ms-settings:bluetooth'),
  sound: uri('ms-settings:sound'),
  battery: uri('ms-settings:batterysaver'),
  date: uri('ms-settings:dateandtime'),
  screenshot: uri('ms-screenclip:'),
  taskmgr: () => void shell.openPath('C:\\Windows\\System32\\Taskmgr.exe'),
  lock: win32.lockScreen,
  sleep: run('rundll32.exe', 'powrprof.dll,SetSuspendState', '0,1,0'),
  restart: async () => {
    if (await confirm(t('Uruchomić komputer ponownie?', 'Restart your computer?'), t('Niezapisane zmiany w otwartych aplikacjach mogą przepaść.', 'You may lose unsaved changes in open apps.'), t('Uruchom ponownie', 'Restart')))
      run('shutdown.exe', '/r', '/t', '0')()
  },
  shutdown: async () => {
    if (await confirm(t('Wyłączyć komputer?', 'Shut down your computer?'), t('Niezapisane zmiany w otwartych aplikacjach mogą przepaść.', 'You may lose unsaved changes in open apps.'), t('Wyłącz', 'Shut Down')))
      run('shutdown.exe', '/s', '/t', '0')()
  },
  logout: async () => {
    if (await confirm(t('Wylogować się?', 'Log out?'), t('Otwarte aplikacje zostaną zamknięte.', 'Open apps will be closed.'), t('Wyloguj', 'Log Out')))
      run('shutdown.exe', '/l')()
  },
  quit: () => app.quit()
}

function sendDesktop(): void {
  panels.sendDesktop(desktop.desktopState())
}

function patchSettings(patch: Partial<AppState['settings']>): void {
  Object.assign(config.settings, patch)
  saveConfig()
  if ('language' in patch) applyLanguage(config.settings.language)
  if ('theme' in patch) nativeTheme.themeSource = config.settings.theme
  if ('openAtLogin' in patch) app.setLoginItemSettings({ openAtLogin: !!patch.openAtLogin })
  if ('liveGlass' in patch) panels.applyGlassMode()
  if ('hideTaskbar' in patch) {
    applyTaskbar()
    scheduleSync(500)
  }
  if (patch.windowAnimations === false) win32.setMinimizeAnimation(true)
  if ('notifications' in patch) win32.muteToasts(!!patch.notifications)
  if ('desktopApps' in patch) sendDesktop()
  if ('desktopIcons' in patch) win32.showNativeDesktopIcons(!patch.desktopIcons)
  if ('desktopIcons' in patch || 'allDisplays' in patch || 'reserveSpace' in patch || 'hideDock' in patch || 'iconSize' in patch) scheduleSync()
}

function toggleDark(): void {
  // Gdy ArgoDock ma własny motyw, zmieniamy tylko jego, a nie cały Windows.
  if (config.settings.theme !== 'system') return patchSettings({ theme: nativeTheme.shouldUseDarkColors ? 'light' : 'dark' })
  const value = nativeTheme.shouldUseDarkColors ? '1' : '0'
  const key = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Themes\\Personalize'
  const set = (name: string, done: () => void): void =>
    void execFile('reg.exe', ['add', key, '/v', name, '/t', 'REG_DWORD', '/d', value, '/f'], done)
  set('AppsUseLightTheme', () => set('SystemUsesLightTheme', win32.broadcastThemeChange))
}

async function act(action: Action, sender: Electron.WebContents): Promise<void> {
  switch (action.type) {
    case 'open': openApp(action.id); break
    case 'newWindow': launchNew(action.id); break
    case 'focusWindow': genie.activate(action.hwnd); break
    case 'quitApp':
      for (const w of running.find((a) => a.id === action.id)?.windows ?? []) win32.closeWindow(w.hwnd)
      break
    case 'pin': pin(action.app, action.index); break
    case 'unpin':
      config.pinned = config.pinned!.filter((a) => a.id !== action.id)
      saveConfig()
      break
    case 'reorder': {
      const order = new Map(action.ids.map((id, i) => [id, i]))
      config.pinned!.sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999))
      saveConfig()
      break
    }
    case 'settings': patchSettings(action.patch); break
    case 'system': await system[action.command](); break
    case 'folder': openFolder(action.folder); break
    case 'keys':
      // Klawisze multimedialne działają globalnie, reszta trafia do aktywnego okna.
      if (activeHwnd && action.codes[0] < 0xa6) win32.activateWindow(activeHwnd)
      win32.sendKeys(...action.codes)
      break
    case 'window':
      if (!activeHwnd) break
      if (action.op === 'minimize') void genie.minimize(activeHwnd)
      else if (action.op === 'maximize') win32.toggleMaximize(activeHwnd)
      else win32.closeWindow(activeHwnd)
      break
    case 'volume':
      win32.setVolume(action.level)
      volume = win32.getVolume()
      break
    case 'toggleDark': toggleDark(); break
    case 'emptyTrash':
      if (await confirm(t('Opróżnić Kosz?', 'Empty the Trash?'), t('Tych elementów nie będzie można odzyskać.', "You won't be able to get these items back."), t('Opróżnij Kosz', 'Empty Trash'))) {
        win32.emptyRecycleBin(slowPoll)
      }
      break
    case 'trashFiles':
      for (const p of action.paths) await shell.trashItem(p).catch((e: Error) => dialog.showErrorBox(t('Nie udało się przenieść do Kosza', "Couldn't move to the Trash"), `${p}\n${e.message}`))
      slowPoll()
      break
    case 'addPaths':
      action.paths.forEach((p, i) => pin(apps.appFromPath(p), action.index + i))
      break
    case 'pickApp': {
      const { filePaths } = await dialog.showOpenDialog({
        title: t('Wybierz aplikację do Docka', 'Choose an app for the Dock'),
        defaultPath: 'C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs',
        buttonLabel: t('Dodaj do Docka', 'Add to Dock'),
        filters: [{ name: t('Aplikacje', 'Apps'), extensions: ['exe', 'lnk'] }],
        properties: ['openFile', 'multiSelections', 'dontAddToRecent', 'noResolveAliases']
      })
      for (const p of filePaths) pin(apps.appFromPath(p))
      break
    }
    case 'launcher': panels.summon('dock', sender); break
    case 'openSettings': openSettings(sender); break
    case 'settingsReset':
      if (await confirm(t('Przywrócić ustawienia domyślne?', 'Restore default settings?'), t('Aplikacje w Docku i układ ikon na biurku zostaną bez zmian.', 'Your Dock apps and desktop layout will stay the same.'), t('Przywróć', 'Restore'))) patchSettings(defaultSettings())
      break
    case 'desktopOpen':
    case 'desktopReveal':
    case 'desktopNextDisplay':
    case 'desktopPlace':
      if (!desktop.isDesktopItem(action.path)) break
      if (action.type === 'desktopOpen') desktop.openItem(action.path)
      else if (action.type === 'desktopReveal') shell.showItemInFolder(action.path)
      else {
        if (action.type === 'desktopPlace') desktop.placeItem(action.path, action.x, action.y)
        else desktop.moveToNextDisplay(action.path)
        sendDesktop()
      }
      break
    case 'desktopArrange':
      desktop.arrange()
      sendDesktop()
      break
    case 'notificationOpen':
      openNote(action.id)
      panels.broadcast('notifications', notes.notifications())
      break
    case 'notificationDismiss':
      notes.dismiss(action.id)
      panels.broadcast('notifications', notes.notifications())
      break
    case 'notificationsClear':
      notes.clearNotifications()
      panels.broadcast('notifications', [])
      break
    case 'updateCheck': void checkUpdate(); break
    case 'updateInstall': void installUpdate(); break
  }
  publish()
}

function openFolder(folder: Folder): void {
  void shell.openPath(app.getPath(folder))
}

function registerIpc(): void {
  ipcMain.handle('state', () => state())
  ipcMain.handle('icon', async (_e, id: string) => {
    if (id === OWN_ICON) return apps.fileIcon(id, process.execPath)
    const file = /^file:\d+:(.+)$/.exec(id)?.[1]
    if (!file) return apps.iconFor(id, apps.lookup(id, running) ?? apps.byAumid(id))
    if (!desktop.isDesktopItem(file)) return null
    return (await desktop.thumbnail(file)) ?? apps.fileIcon(id, file)
  })
  ipcMain.handle('desktop', (e) => ({ ...desktop.desktopState(), displayId: panels.panelFor(e.sender)?.displayId }))
  ipcMain.handle('installed', () => apps.installedApps())
  ipcMain.handle('covered', (e) => panels.panelFor(e.sender)?.covered ?? false)
  ipcMain.handle('glass-source', (e) => panels.glassSource(e.sender))
  ipcMain.on('act', (e, action: Action) => void act(action, e.sender))
  ipcMain.handle('notifications', () => notes.notifications())
  ipcMain.on('titlebar', (e, op: TitleBarOp) => bars.titleBarAction(e.sender, op))
  ipcMain.on('genie-ready', (_e, hwnd: number) => genie.ready(hwnd))
  ipcMain.on('genie-done', (_e, hwnd: number) => genie.finished(hwnd))
  ipcMain.on('interactive', (e, on: boolean) => {
    const p = panels.panelFor(e.sender)
    if (p) panels.setCatching(p, on)
  })
  ipcMain.on('popup', (e, open: boolean) => {
    const p = panels.panelFor(e.sender)
    if (p) panels.setPopup(p, open)
  })
  ipcMain.on('keyboard', (e, on: boolean) => {
    const p = panels.panelFor(e.sender)
    if (p) panels.setKeyboard(p, on)
  })
}
