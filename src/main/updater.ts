/**
 * Aktualizacje z wydań na GitHubie. Przy starcie nowa wersja instaluje się sama, a gdy program już działa,
 * pobiera się w tle i przychodzi powiadomienie. Podmianą plików zajmuje się instalator uruchomiony z --update.
 */
import { app, net } from 'electron'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import type { UpdateState } from '../shared/types'
import { config, saveConfig } from './config'

const REPO = 'mikusiekq/argodock'
const FOLDER = join(tmpdir(), 'argodock-aktualizacja')
const EVERY = 60 * 60_000

interface Release {
  version: string
  url: string
  sha256: string
}

let state: UpdateState = { status: 'idle' }
let ready: { version: string; file: string; sha256: string } | null = null
let working: Promise<void> | null = null
let changed: () => void = () => {}
let announce: (version: string) => void = () => {}

export const updateState = (): UpdateState => state
/** Tylko zainstalowana kopia może się podmienić. */
const installed = (): boolean => existsSync(join(dirname(process.execPath), 'install.json'))

function set(next: UpdateState): void {
  state = next
  changed()
}

export function newer(a: string, b: string): boolean {
  const [x, y] = [a, b].map((v) => v.split('.').map(Number))
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]
  return false
}

async function latest(): Promise<Release | null> {
  const response = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store', signal: AbortSignal.timeout(20_000)
  })
  // Brak wydań to nie błąd.
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`GitHub: ${response.status}`)
  const { tag_name, assets } = (await response.json()) as {
    tag_name: string
    assets: { name: string; browser_download_url: string; digest: string | null }[]
  }
  const version = /^v?(\d+\.\d+\.\d+)$/.exec(tag_name)?.[1]
  const asset = assets.find((a) => /^ArgoDock.*Setup.*\.exe$/i.test(a.name))
  const sha256 = /^sha256:([\da-f]{64})$/i.exec(asset?.digest ?? '')?.[1]
  if (!version || !asset || !sha256) return null
  if (!asset.browser_download_url.startsWith(`https://github.com/${REPO}/releases/download/`)) return null
  return { version, url: asset.browser_download_url, sha256: sha256.toLowerCase() }
}

async function hashOf(file: string): Promise<string> {
  const hash = createHash('sha256')
  await pipeline(createReadStream(file), hash)
  return hash.digest('hex')
}

async function download({ version, url, sha256 }: Release): Promise<string> {
  const name = `ArgoDock-Setup-${version}.exe`
  const file = join(FOLDER, name)
  mkdirSync(FOLDER, { recursive: true })
  for (const old of readdirSync(FOLDER)) if (old !== name) rmSync(join(FOLDER, old), { force: true })
  if (existsSync(file) && (await hashOf(file)) === sha256) return file

  // Limit dotyczy ciszy w transmisji, a nie całego pobierania, bo wolne łącze też ma prawo skończyć.
  const abort = new AbortController()
  let silence = setTimeout(() => abort.abort(), 60_000)
  const hash = createHash('sha256')
  try {
    const response = await net.fetch(url, { signal: abort.signal, cache: 'no-store' })
    if (!response.ok || !response.body) throw new Error(`Pobieranie: ${response.status}`)
    const watch = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        clearTimeout(silence)
        silence = setTimeout(() => abort.abort(), 60_000)
        hash.update(chunk)
        done(null, chunk)
      }
    })
    const body = Readable.fromWeb(response.body as Parameters<typeof Readable.fromWeb>[0])
    await pipeline(body, watch, createWriteStream(`${file}.part`), { signal: abort.signal })
  } finally {
    clearTimeout(silence)
  }
  if (hash.digest('hex') !== sha256) {
    rmSync(`${file}.part`, { force: true })
    throw new Error('Pobrany plik jest uszkodzony.')
  }
  renameSync(`${file}.part`, file)
  return file
}

async function run(start: boolean): Promise<void> {
  try {
    set({ status: 'checking' })
    const release = await latest()
    if (!release || !newer(release.version, app.getVersion())) return set({ status: 'current' })
    if (ready?.version !== release.version || ready.sha256 !== release.sha256) {
      set({ status: 'downloading', version: release.version })
      ready = { version: release.version, sha256: release.sha256, file: await download(release) }
    }
    set({ status: 'ready', version: release.version })
    // Jedna samodzielna próba na wersję. Bez tego nieudana instalacja powtarzałaby się przy każdym starcie.
    if (start && config.updateTried !== release.version) await installUpdate()
    else if (config.updateAnnounced !== release.version || start) {
      config.updateAnnounced = release.version
      saveConfig()
      announce(release.version)
    }
  } catch (error) {
    console.warn('Aktualizacja:', error)
    set({ status: 'error' })
  }
}

export function checkUpdate(start = false): Promise<void> {
  if (!installed()) {
    set({ status: 'current' })
    return Promise.resolve()
  }
  return (working ??= run(start).finally(() => (working = null)))
}

/** Uruchamia instalator, który zamknie ten program, podmieni pliki i otworzy go ponownie. */
export async function installUpdate(): Promise<void> {
  if (!ready) return
  const { file, version, sha256 } = ready
  // Plik leży w folderze tymczasowym, więc tuż przed uruchomieniem sprawdzamy go jeszcze raz.
  if (!existsSync(file) || (await hashOf(file)) !== sha256) {
    ready = null
    return set({ status: 'error' })
  }
  config.updateTried = version
  saveConfig()
  set({ status: 'installing', version })
  const child = spawn(file, ['--update'], { detached: true, stdio: 'ignore' })
  child.once('error', () => set({ status: 'ready', version }))
  child.unref()
  // Gdyby instalator nie zdołał nas zamknąć, przycisk znowu ma działać.
  setTimeout(() => set({ status: 'ready', version }), 90_000)
}

export function startUpdater(onChange: () => void, onReady: (version: string) => void): NodeJS.Timeout {
  changed = onChange
  announce = onReady
  if (config.updateTried === app.getVersion()) {
    // Aktualizacja się udała, więc instalator nie jest już potrzebny.
    rmSync(FOLDER, { recursive: true, force: true })
    config.updateTried = null
    saveConfig()
  }
  if (config.settings.autoUpdate) void startCheck()
  return setInterval(() => config.settings.autoUpdate && void checkUpdate(), EVERY)
}

/** Zaraz po włączeniu komputera sieć bywa jeszcze niegotowa, więc start ma kilka podejść. */
async function startCheck(): Promise<void> {
  for (const wait of [3000, 15_000, 45_000]) {
    await new Promise((r) => setTimeout(r, wait))
    await checkUpdate(true)
    if (state.status !== 'error') return
  }
}
