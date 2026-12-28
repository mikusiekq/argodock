/**
 * Instalator i odinstalowywanie. Plik instalacyjny to ta sama aplikacja, spakowana do jednego exe:
 * rozpakowuje się do folderu tymczasowego, pokazuje to okno i kopiuje siebie w docelowe miejsce.
 */
import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron'
import { execFile, spawn, spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, resolve } from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { promisify } from 'node:util'
// Zwykłe fs w Electronie widzi app.asar jako folder, a tu trzeba go skopiować jako plik.
import fs from 'original-fs'
import type { SetupInfo, SetupOptions, SetupResult } from '../shared/types'
import * as win32 from './win32'

const run = promisify(execFile)

const NAME = 'ArgoDock'
const EXE = `${NAME}.exe`
const MANIFEST = 'install.json'
const APP_ID = 'app.argodock.desktop'
const KEY = `HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\${NAME}`

const uninstalling = process.argv.includes('--uninstall')
/** Uruchomiony przez działający program: aktualizuje bez pytania i otwiera go ponownie. */
const updating = process.argv.includes('--update')
const source = dirname(process.execPath)
const userData = join(app.getPath('appData'), app.getName())
const startShortcut = join(app.getPath('appData'), 'Microsoft\\Windows\\Start Menu\\Programs', `${NAME}.lnk`)
const desktopShortcut = join(app.getPath('desktop'), `${NAME}.lnk`)

let window: BrowserWindow
let target = ''
let busy = false

/** Środowisko bez zmiennych instalatora. Z nimi zainstalowany program też otworzyłby instalator. */
const cleanEnv = (): NodeJS.ProcessEnv =>
  Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('PORTABLE_EXECUTABLE')))

async function installedAt(): Promise<string | null> {
  try {
    const { stdout } = await run('reg.exe', ['query', KEY, '/v', 'InstallLocation'], { windowsHide: true })
    const path = /REG_SZ\s+(.+?)\s*$/m.exec(stdout)?.[1]
    return path && fs.existsSync(join(path, EXE)) ? path : null
  } catch {
    return null
  }
}

function listFiles(root: string): { path: string; size: number }[] {
  return fs.readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => {
      const full = join(e.parentPath, e.name)
      return { path: relative(root, full), size: fs.statSync(full).size }
    })
    .filter((f) => f.path !== MANIFEST)
}

/** Pliki zapisane przez instalator. Tylko one mogą zostać usunięte. */
function manifest(root: string): string[] {
  const file = join(root, MANIFEST)
  if (!fs.existsSync(file)) return []
  const { files } = JSON.parse(fs.readFileSync(file, 'utf8')) as { files: string[] }
  return files.filter((f) => resolve(root, f).startsWith(resolve(root) + '\\'))
}

const report = (progress: number): void => window.webContents.send('setup-progress', progress)

// ---------------------------------------------------------------- działający program

async function runningPids(root: string): Promise<number[]> {
  const path = join(root, EXE).replace(/'/g, "''")
  const script = `Get-Process ${NAME} -ErrorAction SilentlyContinue | Where-Object Path -eq '${path}' | ForEach-Object Id`
  const { stdout } = await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true })
  const own = new Set(app.getAppMetrics().map((m) => m.pid))
  return stdout.split(/\s+/).filter(Boolean).map(Number).filter((pid) => !own.has(pid))
}

/** Prosi działający ArgoDock o zamknięcie, żeby sam oddał pasek zadań. Zamyka go siłą dopiero, gdy nie odpowiada. */
async function stopRunning(root: string): Promise<void> {
  if (!(await runningPids(root)).length) return
  spawn(join(root, EXE), ['--quit'], { env: cleanEnv(), detached: true, stdio: 'ignore' }).unref()
  let pids: number[] = []
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 700))
    pids = await runningPids(root)
    if (!pids.length) return
  }
  for (const pid of pids) {
    try {
      process.kill(pid)
    } catch {
      // Proces zdążył się zamknąć sam.
    }
  }
  await new Promise((r) => setTimeout(r, 600))
  win32.showNativeDesktopIcons(true)
  const settings = join(userData, 'argodock.json')
  if (fs.existsSync(settings) && /"taskbarTaken": true/.test(fs.readFileSync(settings, 'utf8'))) win32.setTaskbarAutoHide(false)
  win32.showTaskbars(true)
}

// ---------------------------------------------------------------- instalacja

/** Windows trzyma pliki programu jeszcze przez chwilę po jego zamknięciu, a antywirus potrafi to wydłużyć. */
async function waitUntilWritable(path: string): Promise<void> {
  for (let left = 40; ; left--) {
    try {
      fs.closeSync(fs.openSync(path, 'r+'))
      return
    } catch (error) {
      const { code } = error as NodeJS.ErrnoException
      if (code === 'ENOENT') return
      if (left === 0 || (code !== 'EBUSY' && code !== 'EPERM')) throw error
      await new Promise((r) => setTimeout(r, 250))
    }
  }
}

async function copy(from: string, to: string, onBytes: (n: number) => void): Promise<void> {
  const counter = new Transform({
    transform(chunk: Buffer, _encoding, done) {
      onBytes(chunk.length)
      done(null, chunk)
    }
  })
  await pipeline(fs.createReadStream(from, { highWaterMark: 1 << 20 }), counter, fs.createWriteStream(to))
}

async function install({ desktop }: SetupOptions): Promise<void> {
  if (resolve(target) === resolve(source)) throw new Error('Wybierz inny folder niż ten, z którego działa instalator.')
  const existing = fs.existsSync(target) && fs.readdirSync(target).length > 0
  if (existing && !fs.existsSync(join(target, EXE))) throw new Error('W tym folderze są inne pliki. Wybierz pusty folder.')
  await stopRunning(target)

  const files = listFiles(source)
  const total = files.reduce((sum, f) => sum + f.size, 0)
  const old = existing ? manifest(target) : []
  // Najpierw sprawdzamy wszystkie pliki, żeby nie zostawić programu podmienionego w połowie.
  for (const { path } of files) await waitUntilWritable(join(target, path))
  let done = 0
  let shown = 0
  fs.mkdirSync(target, { recursive: true })
  for (const { path } of files) {
    const to = join(target, path)
    fs.mkdirSync(dirname(to), { recursive: true })
    await copy(join(source, path), to, (n) => {
      done += n
      if (done / total - shown < 0.004) return
      shown = done / total
      report(shown)
    })
  }
  const current = new Set(files.map((f) => f.path))
  for (const path of old) if (!current.has(path)) fs.rmSync(join(target, path), { force: true })
  fs.writeFileSync(join(target, MANIFEST), JSON.stringify({ version: app.getVersion(), files: [...current, MANIFEST] }))

  const exe = join(target, EXE)
  const link = { target: exe, cwd: target, description: 'Pasek menu i Dock', appUserModelId: APP_ID }
  if (!shell.writeShortcutLink(startShortcut, link)) throw new Error('Nie udało się utworzyć skrótu w menu Start.')
  if (desktop) shell.writeShortcutLink(desktopShortcut, link)

  const values: [string, string, string][] = [
    ['DisplayName', 'REG_SZ', NAME],
    ['DisplayVersion', 'REG_SZ', app.getVersion()],
    ['Publisher', 'REG_SZ', NAME],
    ['DisplayIcon', 'REG_SZ', exe],
    ['InstallLocation', 'REG_SZ', target],
    ['UninstallString', 'REG_SZ', `"${exe}" --uninstall`],
    ['EstimatedSize', 'REG_DWORD', String(Math.round(total / 1024))],
    ['NoModify', 'REG_DWORD', '1'],
    ['NoRepair', 'REG_DWORD', '1']
  ]
  for (const [name, type, data] of values) {
    await run('reg.exe', ['add', KEY, '/v', name, '/t', type, '/d', data, '/f'], { windowsHide: true })
  }
  report(1)
}

// ---------------------------------------------------------------- odinstalowanie

const CLEANUP = `param($list, $wait)
$ErrorActionPreference = 'SilentlyContinue'
Wait-Process -Id $wait -Timeout 30
Start-Sleep -Milliseconds 800
$data = [IO.File]::ReadAllText($list, [Text.Encoding]::UTF8) | ConvertFrom-Json
foreach ($f in $data.files) { Remove-Item -LiteralPath (Join-Path $data.root $f) -Force }
Get-ChildItem -LiteralPath $data.root -Directory -Recurse | Sort-Object { $_.FullName.Length } -Descending |
  Where-Object { -not (Get-ChildItem -LiteralPath $_.FullName -Force) } | Remove-Item -Force
if (-not (Get-ChildItem -LiteralPath $data.root -Force)) { Remove-Item -LiteralPath $data.root -Force }
Remove-Item -LiteralPath $list, $PSCommandPath -Force
`

async function uninstall({ settings }: SetupOptions): Promise<void> {
  const files = manifest(source)
  if (!files.length) throw new Error('Brakuje listy zainstalowanych plików. Zainstaluj ArgoDock ponownie i spróbuj jeszcze raz.')
  await stopRunning(source)
  report(0.4)
  if (app.getLoginItemSettings().openAtLogin) app.setLoginItemSettings({ openAtLogin: false })
  for (const link of [startShortcut, desktopShortcut]) {
    // Skrót o tej samej nazwie, ale do czegoś innego, nie jest nasz.
    if (fs.existsSync(link) && resolve(shell.readShortcutLink(link).target) === resolve(process.execPath)) fs.rmSync(link)
  }
  // Wpis innej kopii programu zostaje.
  const registered = await installedAt()
  if (registered && resolve(registered) === resolve(source)) await run('reg.exe', ['delete', KEY, '/f'], { windowsHide: true })
  if (settings) fs.rmSync(userData, { recursive: true, force: true })

  // Działający program nie może usunąć sam siebie, więc pliki sprząta skrypt po zamknięciu okna.
  const base = join(tmpdir(), `argodock-usun-${process.pid}`)
  // debug.log dopisuje sam Chromium, więc nie ma go na liście.
  fs.writeFileSync(`${base}.json`, JSON.stringify({ root: source, files: [...files, 'debug.log'] }))
  fs.writeFileSync(`${base}.ps1`, CLEANUP)
  app.once('will-quit', () => {
    // PowerShell uruchomiony jako proces odłączony nie ma konsoli i kończy się bez wykonania skryptu.
    // Przez "start" dostaje ukrytą konsolę i działa dalej po zamknięciu programu.
    const script = `powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File "${base}.ps1" "${base}.json" ${process.pid}`
    spawnSync('cmd.exe', ['/d', '/s', '/c', `"start "" /b ${script}"`], { cwd: tmpdir(), stdio: 'ignore', windowsHide: true, windowsVerbatimArguments: true })
  })
  report(1)
}

// ---------------------------------------------------------------- okno

async function info(): Promise<SetupInfo> {
  const found = uninstalling ? source : await installedAt()
  target = found ?? join(app.getPath('home'), 'AppData\\Local\\Programs', NAME)
  return { mode: uninstalling ? 'uninstall' : found ? 'update' : 'install', target, version: app.getVersion(), auto: updating && !!found }
}

function explain(error: unknown): string {
  const { code, message } = error as NodeJS.ErrnoException
  if (code === 'ENOSPC') return 'Na dysku brakuje miejsca. Zwolnij około 400 MB i spróbuj ponownie.'
  if (code === 'EPERM' || code === 'EACCES') return 'Brak uprawnień do zapisu w tym folderze. Wybierz inny.'
  if (code === 'EBUSY') return 'Plik programu jest w użyciu. Zamknij ArgoDock i spróbuj ponownie.'
  return message
}

ipcMain.handle('setup-info', info)
ipcMain.handle('setup-browse', async () => {
  const { filePaths } = await dialog.showOpenDialog(window, { title: 'Gdzie zainstalować ArgoDock?', properties: ['openDirectory', 'createDirectory'] })
  const [folder] = filePaths
  if (folder) target = basename(folder).toLowerCase() === NAME.toLowerCase() ? folder : join(folder, NAME)
  return target
})
ipcMain.handle('setup-start', async (_e, options: SetupOptions): Promise<SetupResult> => {
  if (busy) return { error: 'Operacja już trwa.' }
  busy = true
  try {
    await (uninstalling ? uninstall(options) : install(options))
    return {}
  } catch (error) {
    console.error(error)
    return { error: explain(error) }
  } finally {
    busy = false
  }
})
ipcMain.on('setup-open', () => {
  spawn(join(target, EXE), [], { cwd: target, env: cleanEnv(), detached: true, stdio: 'ignore' }).unref()
  app.quit()
})

app.on('window-all-closed', () => app.quit())

// Drugie kliknięcie w plik instalacyjny pokazuje okno, które już jest otwarte.
const first = app.requestSingleInstanceLock()
if (!first) app.quit()
app.on('second-instance', () => {
  if (!window || window.isDestroyed()) return
  if (window.isMinimized()) window.restore()
  window.focus()
})

if (first) void app.whenReady().then(() => {
  window = new BrowserWindow({
    width: 680, height: 460, center: true, show: false, frame: false, transparent: true, backgroundColor: '#00000000',
    hasShadow: false, resizable: false, maximizable: false, fullscreenable: false,
    title: uninstalling ? 'Odinstaluj ArgoDock' : 'Instalator ArgoDock',
    webPreferences: { preload: join(__dirname, '../preload/index.cjs'), sandbox: true }
  })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.on('will-navigate', (e) => e.preventDefault())
  window.on('page-title-updated', (e) => e.preventDefault())
  // Przerwane kopiowanie zostawiłoby niepełny program.
  window.on('close', (e) => busy && e.preventDefault())
  window.once('ready-to-show', () => window.show())
  void window.loadFile(join(__dirname, '../renderer/setup.html'))
})
