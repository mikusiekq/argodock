import { useEffect, useMemo, useRef, useState } from 'react'
import { t } from '../../shared/i18n'
import type { AppState, DockApp } from '../../shared/types'
import { Glass, material, useGlassRenderer } from '../glass/Glass'
import { AppIcon } from '../ui/AppIcon'
import { argo, holdMouse, ifMouse, usePopup } from '../ui/hooks'
import { GlassMenu } from '../ui/Menu'
import { Symbol } from '../ui/symbols'

const plain = (s: string): string => s.toLocaleLowerCase('pl').normalize('NFD').replace(/\p{M}/gu, '').replace(/ł/g, 'l')

/** Windows nie zna kategorii aplikacji, więc rozpoznajemy je po nazwie. */
const categories: [string, string, RegExp][] = [
  ['Gry', 'Games', /game|steam|epic|riot|roblox|minecraft|fortnite|xbox|battle\.net|ubisoft|\bea\b|gog|launcher|client\b|symulator|simulator|flipper|modrinth|lunar|badlion|valorant|rockstar/i],
  ['Społecznościowe', 'Social', /discord|whatsapp|messenger|telegram|signal|slack|teams|zoom|skype|instagram|facebook|snapchat|tiktok|łącze z telefonem|phone link/i],
  ['Kreatywność', 'Creativity', /blender|photoshop|illustrator|premiere|after effects|figma|gimp|inkscape|krita|canva|capcut|davinci|blockbench|bambu|paint|clipchamp|\bobs\b|audacity|medal|zdjęcia|photos|cinema|unity|unreal|roblox studio/i],
  ['Programowanie', 'Developer Tools', /visual studio|vs ?code|cursor|github|\bgit\b|docker|node|python|java|jetbrains|intellij|webstorm|pycharm|rider|postman|mongo|antigravity|claude|terminal|powershell|sublime|wiersz pole|command prompt|developer|sdk|debug/i],
  ['Produktywność', 'Productivity', /word|excel|powerpoint|outlook|onenote|access|publisher|onedrive|notion|obsidian|to ?do|kalendarz|calendar|notatnik|notepad|kalkulator|calculator|acrobat|pdf|chrome|opera|firefox|brave|edge|poczta|mail|chatgpt|copilot/i],
  ['Multimedia', 'Entertainment', /spotify|vlc|media|muzyka|music|video|filmy|movies|netflix|youtube|itunes|player|odtwarzacz|dźwięk|sound|camera|aparat/i]
]
const TOOLS = 'Narzędzia'
const categoryOf = (a: DockApp): string => categories.find(([, , p]) => p.test(a.name))?.[0] ?? TOOLS
const categoryLabel = (name: string): string => t(name, categories.find(([pl]) => pl === name)?.[1] ?? 'Utilities')

interface Props {
  state: AppState
  close: () => void
  launch: (app: DockApp) => void
  /** Upuszczenie ikony nad Dockiem. Zwraca true, jeśli trafiła na szkło. */
  drop: (app: DockApp, x: number, y: number) => boolean
}

export function Launcher({ state, close: unmount, launch, drop }: Props) {
  const renderer = useGlassRenderer()
  const [closing, setClosing] = useState(false)
  const close = (): void => {
    setClosing(true)
    renderer?.animate(260)
    setTimeout(unmount, 170)
  }
  const [apps, setApps] = useState<DockApp[] | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<string | null>(null)
  const [list, setList] = useState(false)
  const [menu, setMenu] = useState<{ app: DockApp; x: number; y: number } | null>(null)
  const [ghost, setGhost] = useState<{ id: string; x: number; y: number } | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const dragged = useRef(false)
  usePopup(true, close)

  useEffect(() => {
    void argo.installedApps().then(setApps)
    // Dock normalnie nie bierze fokusu, ale do pisania jest potrzebny.
    argo.keyboard(true)
    const focus = (): void => input.current?.focus()
    focus()
    addEventListener('focus', focus)
    return () => {
      removeEventListener('focus', focus)
      argo.keyboard(false)
    }
  }, [])

  const present = useMemo(() => {
    const used = new Set(apps?.map(categoryOf))
    return [...categories.map(([name]) => name), TOOLS].filter((c) => used.has(c))
  }, [apps])

  const q = plain(query.trim())
  const found = useMemo(() => {
    if (!apps) return []
    if (q) {
      return apps
        .filter((a) => plain(a.name).includes(q))
        .sort((a, b) => Number(plain(b.name).startsWith(q)) - Number(plain(a.name).startsWith(q)))
    }
    return category ? apps.filter((a) => categoryOf(a) === category) : apps
  }, [apps, q, category])
  const suggested = !q && !category ? state.suggested.flatMap((id) => apps?.find((a) => a.id === id) ?? []).slice(0, 7) : []

  const open = (app: DockApp): void => {
    close()
    launch(app)
  }

  const press = (app: DockApp, e: React.PointerEvent): void => {
    dragged.current = false
    if (e.button !== 0) return
    const { clientX, clientY } = e
    const move = (m: PointerEvent): void => {
      if (!(m.buttons & 1)) return
      if (!dragged.current && Math.hypot(m.clientX - clientX, m.clientY - clientY) < 8) return
      dragged.current = true
      setGhost({ id: app.id, x: m.clientX, y: m.clientY })
    }
    const stop = (): void => {
      removeEventListener('pointermove', move)
      removeEventListener('pointerup', end)
      removeEventListener('pointercancel', stop)
      release()
      setGhost(null)
    }
    const end = (m: PointerEvent): void => {
      stop()
      if (dragged.current) drop(app, m.clientX, m.clientY)
    }
    const release = holdMouse(ifMouse(e, stop))
    addEventListener('pointermove', move)
    addEventListener('pointerup', end)
    addEventListener('pointercancel', stop)
  }

  const entry = (app: DockApp, key = app.id) => (
    <Entry
      key={key}
      app={app}
      press={(e) => press(app, e)}
      open={() => !dragged.current && open(app)}
      menu={(x, y) => setMenu({ app, x, y })}
    />
  )

  const pinned = menu && state.pinned.some((p) => p.id === menu.app.id)
  return (
    <>
      <Glass glass={{ ...material('menu', state.dark), radius: 34 }} className={`launcher${closing ? ' closing' : ''}`} data-hit data-popup>
        <form onSubmit={(e) => { e.preventDefault(); if (found[0]) open(found[0]) }}>
          <Symbol name="search" size={22} />
          <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Aplikacje', 'Apps')} aria-label={t('Szukaj aplikacji', 'Search apps')} spellCheck={false} />
          <button type="button" className="icon-button" title={list ? t('Pokaż jako siatkę', 'Show as grid') : t('Pokaż jako listę', 'Show as list')} aria-label={list ? t('Pokaż jako siatkę', 'Show as grid') : t('Pokaż jako listę', 'Show as list')} onClick={() => setList(!list)}>
            <Symbol name={list ? 'grid' : 'list'} size={16} />
          </button>
        </form>
        {!q && (
          <div className="launcher-categories">
            {[null, ...present].map((c) => (
              <button key={c ?? 'all'} aria-pressed={category === c} onClick={() => setCategory(c)}>{c ? categoryLabel(c) : t('Wszystkie', 'All')}</button>
            ))}
          </div>
        )}
        <div className={`launcher-scroll${list ? ' as-list' : ''}`} key={category}>
          {suggested.length > 0 && !list && <div className="launcher-grid suggested">{suggested.map((a) => entry(a, `s-${a.id}`))}</div>}
          <div className="launcher-grid">{found.map((a) => entry(a))}</div>
          {apps && !found.length && (
            <div className="launcher-empty">
              <p>{t(`Nie ma aplikacji „${query}”.`, `No app called “${query}”.`)}</p>
              <button className="pill-button" onClick={() => { close(); argo.act({ type: 'pickApp' }) }}>{t('Wybierz plik programu…', 'Choose a program file…')}</button>
            </div>
          )}
        </div>
      </Glass>
      {ghost && <div className="launcher-ghost" style={{ translate: `${ghost.x - 32}px ${ghost.y - 32}px` }}><AppIcon id={ghost.id} /></div>}
      {menu && (
        <GlassMenu
          dark={state.dark}
          close={() => setMenu(null)}
          className="launcher-menu"
          style={{ left: Math.min(menu.x, innerWidth - 260), top: Math.min(menu.y, innerHeight - 90) }}
          entries={[
            { label: t('Otwórz', 'Open'), icon: 'expand', run: () => open(menu.app) },
            pinned
              ? { label: t('Usuń z Docka', 'Remove from Dock'), icon: 'close', run: () => argo.act({ type: 'unpin', id: menu.app.id }) }
              : { label: t('Dodaj do Docka', 'Add to Dock'), icon: 'plus', run: () => argo.act({ type: 'pin', app: menu.app }) }
          ]}
        />
      )}
    </>
  )
}

function Entry({ app, open, press, menu }: { app: DockApp; open: () => void; press: (e: React.PointerEvent) => void; menu: (x: number, y: number) => void }) {
  const [visible, setVisible] = useState(false)
  const box = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // Ikony wczytujemy dopiero, gdy zbliżą się do widocznej części listy.
    const observer = new IntersectionObserver(([e]) => e.isIntersecting && setVisible(true), { rootMargin: '160px' })
    observer.observe(box.current!)
    return () => observer.disconnect()
  }, [])
  return (
    <button ref={box} className="entry" title={app.name} onPointerDown={press} onClick={open} onContextMenu={(e) => menu(e.clientX, e.clientY)}>
      <AppIcon id={app.id} visible={visible} />
      <span>{app.name}</span>
    </button>
  )
}
