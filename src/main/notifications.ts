/**
 * Powiadomienia z lokalnej bazy Windows, tylko do odczytu. Nic nie opuszcza komputera.
 */
import { nativeImage } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync, type StatementSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import type { NotificationItem } from '../shared/types'
import { nameForAumid } from './apps'
import { config, saveConfig } from './config'

interface Row {
  id: number
  arrived: string
  aumid: string
  payload: Uint8Array
}

const FILE = join(process.env.LOCALAPPDATA ?? '', 'Microsoft\\Windows\\Notifications\\wpndatabase.db')

let query: StatementSync | null = null
let lastId = -1
let list: NotificationItem[] = []
const dismissed = new Set<number>()
const links = new Map<number, string>()

const decode = (s: string): string =>
  s
    .replace(/<!\[CDATA\[(.*?)\]\]>/gs, '$1')
    .replace(/&#x([\da-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(Number(d)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
    .trim()

/** Tylko pliki z lokalnego dysku: pobranie obrazka z sieci zdradziłoby nadawcy, że powiadomienie odczytano. */
function localImage(source: string | undefined): string | undefined {
  if (!source) return undefined
  try {
    const path = /^file:/i.test(source) ? fileURLToPath(source) : source
    if (!/^[a-z]:[\\/]/i.test(path) || !existsSync(path)) return undefined
    const image = nativeImage.createFromPath(path)
    return image.isEmpty() ? undefined : image.resize({ height: 80 }).toDataURL()
  } catch {
    return undefined
  }
}

function parse(row: Row): NotificationItem | null {
  const xml = Buffer.from(row.payload).toString('utf8')
  const binding = /<binding[^>]*>(.*?)<\/binding>/s.exec(xml)?.[1] ?? xml
  const texts = [...binding.matchAll(/<text[^>]*?(?<!\/)>(.*?)<\/text>/gs)].map((m) => decode(m[1])).filter(Boolean)
  if (!texts.length) return null
  const logo = /<image[^>]*appLogoOverride[^>]*>/i.exec(binding)?.[0]
  const toast = /<toast[^>]*>/.exec(xml)?.[0] ?? ''
  const link = /activationType="protocol"/i.test(toast) ? decode(/launch="([^"]*)"/.exec(toast)?.[1] ?? '') : ''
  if (/^https?:\/\//i.test(link)) links.set(row.id, link)
  return {
    id: row.id,
    appId: row.aumid,
    app: nameForAumid(row.aumid),
    title: texts[0],
    body: texts.slice(1).join('\n'),
    image: localImage(logo && decode(/src="([^"]*)"/.exec(logo)?.[1] ?? '')),
    // FILETIME: setki nanosekund od 1601 roku.
    time: Number(BigInt(row.arrived) / 10_000n) - 11_644_473_600_000
  }
}

/** Zwraca nowe powiadomienia od ostatniego sprawdzenia. */
export function pollNotifications(): NotificationItem[] {
  try {
    if (!query) {
      if (!existsSync(FILE)) return []
      query = new DatabaseSync(FILE, { readOnly: true }).prepare(
        `select n."Order" as id, cast(n.ArrivalTime as text) as arrived, h.PrimaryId as aumid, n.Payload as payload
         from Notification n join NotificationHandler h on h.RecordId = n.HandlerId
         where n.Type = 'toast' and n."Order" > ? order by n."Order"`
      )
    }
    const first = lastId < 0
    const rows = query.all(first ? config.notificationsClearedTo : lastId) as unknown as Row[]
    if (first) lastId = config.notificationsClearedTo
    if (!rows.length) return []
    lastId = rows.at(-1)!.id
    const fresh = rows.map(parse).filter((n) => n !== null)
    list = [...fresh.toReversed(), ...list].slice(0, 40)
    return first ? [] : fresh
  } catch (error) {
    // Baza bywa chwilowo zablokowana przez Windows. Następna próba za moment.
    console.warn('Powiadomienia:', error)
    query = null
    return []
  }
}

/** Powiadomienie od samego programu. Nowsze zastępuje poprzednie o tym samym numerze. */
export function addOwn(item: NotificationItem): void {
  dismissed.delete(item.id)
  list = [item, ...list.filter((n) => n.id !== item.id)].slice(0, 40)
}

export const notifications = (): NotificationItem[] => list.filter((n) => !dismissed.has(n.id))
export const linkOf = (id: number): string | undefined => links.get(id)
export const appOf = (id: number): string | undefined => list.find((n) => n.id === id)?.appId
export const dismiss = (id: number): void => void dismissed.add(id)

export function clearNotifications(): void {
  config.notificationsClearedTo = Math.max(lastId, 0)
  list = []
  saveConfig()
}
