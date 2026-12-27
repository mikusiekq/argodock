import { app, nativeImage, screen, shell } from 'electron'
import { existsSync, readdirSync, statSync, watch } from 'node:fs'
import { extname, join } from 'node:path'
import type { DesktopItem, DesktopState, IconImage } from '../shared/types'
import { setDesktopApps } from './apps'
import { config, saveConfig } from './config'
import * as win32 from './win32'

const folders = [app.getPath('desktop'), join(process.env.PUBLIC ?? 'C:\\Users\\Public', 'Desktop')]
const IMAGE = /\.(png|jpe?g|gif|webp|bmp|heic|tiff?|mp4|mkv|mov|avi|webm)$/i
const PROGRAM = /\.(lnk|exe|url|appref-ms)$/i

let items: DesktopItem[] = []

function scan(): DesktopItem[] {
  const found: DesktopItem[] = []
  for (const folder of folders) {
    if (!existsSync(folder)) continue
    for (const file of readdirSync(folder)) {
      const path = join(folder, file)
      try {
        if (win32.isHiddenFile(path)) continue
        const info = statSync(path)
        const program = PROGRAM.test(file)
        const kind = info.isDirectory() ? 'folder' : program ? 'app' : IMAGE.test(file) ? 'image' : 'file'
        const name = program ? file.slice(0, -extname(file).length) : file
        found.push({ path, name, kind, icon: `file:${Math.round(info.mtimeMs)}:${path}` })
      } catch {
        // Plik zniknął między odczytem listy a sprawdzeniem, więc go pomijamy.
      }
    }
  }
  return found.sort((a, b) => a.name.localeCompare(b.name, 'pl', { numeric: true }))
}

export function desktopState(): DesktopState {
  const displays = new Set(screen.getAllDisplays().map((d) => d.id))
  const primary = screen.getPrimaryDisplay().id
  const places: DesktopState['places'] = {}
  const shown = config.settings.desktopApps ? items : items.filter((i) => i.kind !== 'app')
  for (const { path } of shown) {
    const saved = config.desktopPlaces[path]
    places[path] = saved && displays.has(saved.display) ? saved : { display: primary }
  }
  return { items: shown, places, displays: displays.size }
}

export function watchDesktop(changed: () => void): void {
  items = scan()
  shareApps()
  let timer: NodeJS.Timeout | undefined
  const refresh = (): void => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      items = scan()
      shareApps()
      changed()
    }, 250)
  }
  for (const folder of folders) if (existsSync(folder)) watch(folder, refresh).on('error', console.warn)
}

/** Skróty z biurka trafiają też na listę aplikacji, bo gry często nie mają wpisu w menu Start. */
function shareApps(): void {
  setDesktopApps(items.filter((i) => i.kind === 'app').map(({ path, name }) => ({ id: path, name, path })))
}

export const isDesktopItem = (path: string): boolean => items.some((i) => i.path === path)

export function placeItem(path: string, x: number, y: number): void {
  const display = desktopState().places[path].display
  config.desktopPlaces[path] = { display, x: Math.round(x), y: Math.round(y) }
  saveConfig()
}

export function moveToNextDisplay(path: string): void {
  const ids = screen.getAllDisplays().map((d) => d.id)
  const now = ids.indexOf(desktopState().places[path].display)
  config.desktopPlaces[path] = { display: ids[(now + 1) % ids.length] }
  saveConfig()
}

export function arrange(): void {
  config.desktopPlaces = {}
  saveConfig()
}

export async function thumbnail(path: string): Promise<IconImage | null> {
  if (!IMAGE.test(path)) return null
  try {
    const image = await nativeImage.createThumbnailFromPath(path, { width: 192, height: 192 })
    return { url: image.toDataURL(), fullBleed: true, pale: false }
  } catch {
    return null
  }
}

export const openItem = (path: string): void => void shell.openPath(path)
