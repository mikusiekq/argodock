import { useEffect, useRef, useState } from 'react'
import type { NotificationItem } from '../../shared/types'
import { Glass, material, useGlassRenderer } from '../glass/Glass'
import { AppIcon } from '../ui/AppIcon'
import { argo } from '../ui/hooks'
import { Symbol } from '../ui/symbols'

const relative = new Intl.RelativeTimeFormat('pl', { numeric: 'auto', style: 'short' })

function age(time: number): string {
  const minutes = Math.round((Date.now() - time) / 60_000)
  if (minutes < 1) return 'teraz'
  if (minutes < 60) return relative.format(-minutes, 'minute')
  if (minutes < 60 * 24) return relative.format(-Math.round(minutes / 60), 'hour')
  return relative.format(-Math.round(minutes / 1440), 'day')
}

function Content({ item }: { item: NotificationItem }) {
  return (
    <>
      <span className="note-icon"><AppIcon id={item.appId} /></span>
      <span className="note-text">
        <span className="note-head"><b>{item.title}</b><time>{age(item.time)}</time></span>
        <span className="note-body">{item.body || item.app}</span>
      </span>
      {item.image && <img className="note-image" src={item.image} alt="" draggable={false} />}
    </>
  )
}

/** Banery w prawym górnym rogu. Znikają po kilku sekundach, kursor je zatrzymuje, przesunięcie w prawo odrzuca. */
export function Banners({ dark, paused, seconds, content }: { dark: boolean; paused: boolean; seconds: number; content: boolean }) {
  const [items, setItems] = useState<NotificationItem[]>([])
  useEffect(() => argo.onBanner((item) => setItems((list) => [item, ...list.filter((n) => n.id !== item.id)].slice(0, 3))), [])
  if (paused) return null
  return (
    <div className="banners">
      {items.map((item) => (
        <Banner key={item.id} item={content ? item : { ...item, title: item.app, body: 'Nowe powiadomienie', image: undefined }} dark={dark} seconds={seconds} done={() => setItems((list) => list.filter((n) => n.id !== item.id))} />
      ))}
    </div>
  )
}

function Banner({ item, dark, seconds, done }: { item: NotificationItem; dark: boolean; seconds: number; done: () => void }) {
  const renderer = useGlassRenderer()
  const box = useRef<HTMLDivElement>(null)
  const [leaving, setLeaving] = useState(false)
  const [hover, setHover] = useState(false)
  const drag = useRef<{ x: number; moved: number } | null>(null)

  useEffect(() => {
    if (hover || leaving) return
    const timer = setTimeout(() => setLeaving(true), seconds * 1000)
    return () => clearTimeout(timer)
  }, [hover, leaving])
  useEffect(() => {
    renderer?.animate(700)
    if (!leaving) return
    const timer = setTimeout(done, 300)
    return () => clearTimeout(timer)
  }, [leaving])

  const dismiss = (): void => {
    argo.act({ type: 'notificationDismiss', id: item.id })
    setLeaving(true)
  }
  return (
    <Glass
      ref={box}
      glass={{ ...material('menu', dark), radius: 24 }}
      className={`note banner${leaving ? ' leaving' : ''}`}
      data-hit
      role="alert"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onPointerDown={(e) => {
        if ((e.target as Element).closest('.note-close')) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { x: e.clientX, moved: 0 }
      }}
      onPointerMove={(e) => {
        if (!drag.current || !(e.buttons & 1)) return
        drag.current.moved = Math.max(0, e.clientX - drag.current.x)
        box.current!.style.translate = `${drag.current.moved}px 0`
        renderer?.invalidate()
      }}
      onPointerUp={() => {
        if (!drag.current) return
        const { moved } = drag.current
        drag.current = null
        if (moved > 90) return dismiss()
        box.current!.style.translate = ''
        renderer?.animate(300)
        if (moved < 4) {
          argo.act({ type: 'notificationOpen', id: item.id })
          setLeaving(true)
        }
      }}
    >
      <Content item={item} />
      <button className="note-close" aria-label="Odrzuć powiadomienie" onClick={dismiss}><Symbol name="close" size={11} /></button>
    </Glass>
  )
}

export function NotificationList({ close }: { close: () => void }) {
  const [items, setItems] = useState<NotificationItem[]>([])
  useEffect(() => argo.onNotifications(setItems), [])
  return (
    <section className="note-list">
      <header>
        <h2>{items.length ? 'Powiadomienia' : 'Brak nowych powiadomień'}</h2>
        {items.length > 0 && <button className="note-clear" onClick={() => argo.act({ type: 'notificationsClear' })}>Wymaż</button>}
      </header>
      <div className="note-scroll">
        {items.map((item) => (
          <div key={item.id} className="note tile">
            <button className="note-open" onClick={() => { close(); argo.act({ type: 'notificationOpen', id: item.id }) }}>
              <Content item={item} />
            </button>
            <button className="note-close" aria-label="Odrzuć powiadomienie" onClick={() => argo.act({ type: 'notificationDismiss', id: item.id })}>
              <Symbol name="close" size={11} />
            </button>
          </div>
        ))}
      </div>
    </section>
  )
}
