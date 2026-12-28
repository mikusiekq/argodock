import { app } from 'electron'
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { DesktopState, DockApp, Settings } from '../shared/types'

interface Stored {
  settings: Settings
  pinned: DockApp[] | null
  firstRun: boolean
  /** Ustawione, dopóki to my ukrywamy pasek zadań. Pozwala go odzyskać po awarii. */
  taskbarTaken: boolean
  desktopPlaces: DesktopState['places']
  notificationsClearedTo: number
  launches: Record<string, number>
  /** Wersja, którą program próbował już zainstalować sam. */
  updateTried: string | null
  updateAnnounced: string | null
}

const defaults: Stored = {
  settings: {
    iconSize: 54,
    magnify: true,
    magnifiedSize: 92,
    hideDock: 'apps',
    allDisplays: true,
    reserveSpace: true,
    hideTaskbar: true,
    notifications: true,
    doNotDisturb: false,
    titleBars: true,
    windowAnimations: true,
    desktopIcons: true,
    desktopApps: false,
    barBackground: true,
    liveGlass: false,
    openAtLogin: false,
    winKey: true,
    autoUpdate: true
  },
  pinned: null,
  firstRun: true,
  taskbarTaken: false,
  desktopPlaces: {},
  notificationsClearedTo: 0,
  launches: {},
  updateTried: null,
  updateAnnounced: null
}

const file = join(app.getPath('userData'), 'argodock.json')

function read(): Stored {
  if (!existsSync(file)) return structuredClone(defaults)
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8')) as Partial<Stored>
    return { ...defaults, ...saved, settings: { ...defaults.settings, ...saved.settings } }
  } catch {
    // Uszkodzony plik odkładamy na bok zamiast go nadpisywać.
    renameSync(file, `${file}.uszkodzony`)
    return structuredClone(defaults)
  }
}

export const config = read()

export function saveConfig(): void {
  const temp = `${file}.tmp`
  writeFileSync(temp, JSON.stringify(config, null, 2))
  renameSync(temp, file)
}
