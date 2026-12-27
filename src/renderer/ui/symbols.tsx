import type { ReactNode } from 'react'

const strokes = {
  search: <><circle cx="8.6" cy="8.6" r="5.1" /><path d="m12.5 12.5 4 4" /></>,
  sliders: <><rect x="2.6" y="3.6" width="14.8" height="5.4" rx="2.7" /><rect x="2.6" y="11" width="14.8" height="5.4" rx="2.7" /><circle cx="14.6" cy="6.3" r="1.5" fill="currentColor" /><circle cx="5.4" cy="13.7" r="1.5" fill="currentColor" /></>,
  info: <><circle cx="10" cy="10" r="7" /><path d="M10 9.2v4.3M10 6.5v.1" /></>,
  gear: <><circle cx="10" cy="10" r="5.4" /><circle cx="10" cy="10" r="1.8" /><path d="M10 2.4v2.2M10 15.4v2.2M2.4 10h2.2M15.4 10h2.2M4.6 4.6l1.6 1.6M13.8 13.8l1.6 1.6M4.6 15.4l1.6-1.6M13.8 6.2l1.6-1.6" /></>,
  bag: <><path d="M4.2 6.5h11.6l.8 9.2a1.4 1.4 0 0 1-1.4 1.5H4.8a1.4 1.4 0 0 1-1.4-1.5z" /><path d="M7.2 8.6V6a2.8 2.8 0 0 1 5.6 0v2.6" /></>,
  stop: <><path d="M7 2.9h6l4.1 4.1v6L13 17.1H7L2.9 13V7z" /><path d="m7.8 7.8 4.4 4.4M12.2 7.8l-4.4 4.4" /></>,
  moon: <path d="M16.4 11.8A7 7 0 0 1 8.2 3.6a7 7 0 1 0 8.2 8.2z" />,
  restart: <><path d="M15.9 7.4A6.6 6.6 0 1 0 16.6 11" /><path d="M16.4 3.6v4h-4" /></>,
  power: <><path d="M6.2 5a6.6 6.6 0 1 0 7.6 0" /><path d="M10 2.6V9" /></>,
  lock: <><rect x="4.4" y="8.8" width="11.2" height="8" rx="2" /><path d="M6.8 8.6V6.2a3.2 3.2 0 0 1 6.4 0v2.4" /></>,
  person: <><circle cx="10" cy="6.8" r="3.2" /><path d="M3.8 16.8c.6-3.2 3-4.8 6.2-4.8s5.600 1.600 6.200 4.800" /></>,
  bell: <><path d="M4.4 14.2c1-1 1.300-2.200 1.300-4.600a4.300 4.300 0 0 1 8.600 0c0 2.400.3 3.600 1.300 4.600z" /><path d="M8.400 16.800a1.800 1.800 0 0 0 3.200 0" /></>,
  list: <path d="M4 5.500h.1M4 10h.1M4 14.500h.1M8 5.500h8.500M8 10h8.500M8 14.500h8.500" />,
  grid: <><rect x="3.500" y="3.500" width="5" height="5" rx="1.500" /><rect x="11.500" y="3.500" width="5" height="5" rx="1.500" /><rect x="3.500" y="11.500" width="5" height="5" rx="1.500" /><rect x="11.500" y="11.500" width="5" height="5" rx="1.500" /></>,
  plus: <path d="M10 4v12M4 10h12" />,
  check: <path d="m4.200 10.600 3.800 3.900 7.800-9" />,
  close: <path d="m5.200 5.200 9.600 9.600M14.800 5.200l-9.600 9.600" />,
  window: <><rect x="2.800" y="4" width="14.400" height="12" rx="2.400" /><path d="M2.800 7.600h14.400" /></>,
  windowPlus: <><rect x="2.800" y="4" width="14.400" height="12" rx="2.400" /><path d="M10 7.400v5.200M7.400 10h5.200" /></>,
  minimize: <><rect x="2.800" y="4" width="14.400" height="12" rx="2.400" /><path d="M7 12.800h6" /></>,
  expand: <path d="M11.800 3.400h4.800v4.800M16.400 3.600l-5 5M8.200 16.600H3.400v-4.800M3.600 16.400l5-5" />,
  folder: <path d="M2.800 6a1.800 1.800 0 0 1 1.800-1.800h3l1.800 2h6A1.800 1.800 0 0 1 17.200 8v6a1.800 1.800 0 0 1-1.800 1.800H4.600A1.800 1.800 0 0 1 2.800 14z" />,
  doc: <><path d="M5 4.400A1.600 1.600 0 0 1 6.600 2.800h4.800L15 6.400v9.200a1.600 1.600 0 0 1-1.600 1.600H6.600A1.600 1.600 0 0 1 5 15.600z" /><path d="M11.200 3v3.600H15" /></>,
  save: <><path d="M10 3v8.600M6.800 8.600 10 11.800l3.200-3.200" /><path d="M3.800 12.600v2.800a1.400 1.400 0 0 0 1.400 1.400h9.600a1.400 1.400 0 0 0 1.400-1.400v-2.800" /></>,
  print: <><path d="M6 7V3.400h8V7" /><rect x="3" y="7" width="14" height="6.800" rx="1.600" /><path d="M6 11.400h8v5.200H6z" /></>,
  undo: <><path d="M6.600 4 3.200 7.400l3.400 3.400" /><path d="M3.400 7.400h8a4.400 4.400 0 0 1 0 8.800H8" /></>,
  redo: <><path d="m13.400 4 3.400 3.400-3.400 3.400" /><path d="M16.600 7.400h-8a4.400 4.400 0 0 0 0 8.800H12" /></>,
  cut: <><circle cx="5.600" cy="14.600" r="2.200" /><circle cx="14.400" cy="14.600" r="2.200" /><path d="M6.900 12.800 13.400 3M13.100 12.800 6.600 3" /></>,
  copy: <><rect x="7" y="7" width="9.800" height="9.800" rx="2" /><path d="M13 4.800a1.600 1.600 0 0 0-1.600-1.600H4.800a1.600 1.600 0 0 0-1.600 1.600v6.600A1.600 1.600 0 0 0 4.800 13" /></>,
  paste: <><rect x="4" y="4.400" width="12" height="12.800" rx="2" /><path d="M7.400 5.800V3.400h5.200v2.400z" /></>,
  select: <path d="M3.200 6V4.800a1.600 1.600 0 0 1 1.600-1.600H6M14 3.200h1.200a1.600 1.600 0 0 1 1.600 1.600V6M16.800 14v1.200a1.600 1.600 0 0 1-1.600 1.600H14M6 16.800H4.800a1.600 1.600 0 0 1-1.600-1.600V14M6.800 10h6.400" />,
  zoomIn: <><circle cx="8.600" cy="8.600" r="5.400" /><path d="m12.600 12.600 4 4M8.600 6.400v4.400M6.400 8.600h4.400" /></>,
  zoomOut: <><circle cx="8.600" cy="8.600" r="5.400" /><path d="m12.600 12.600 4 4M6.400 8.600h4.400" /></>,
  help: <><circle cx="10" cy="10" r="7" /><path d="M7.900 8a2.100 2.100 0 1 1 3.200 1.800c-.8.500-1.100.900-1.100 1.700M10 13.700v.1" /></>,
  home: <path d="M3 9.400 10 3.400l7 6M5 8.200v8.200h10V8.200" />,
  desktop: <><rect x="2.800" y="3.800" width="14.400" height="9.800" rx="1.800" /><path d="M7.200 16.800h5.600M10 13.800v2.800" /></>,
  download: <><circle cx="10" cy="10" r="7" /><path d="M10 6v7.400M7.200 10.800l2.800 2.800 2.800-2.800" /></>,
  photo: <><rect x="2.800" y="4" width="14.400" height="12" rx="2.200" /><path d="m3.200 14 4-4 3 3 2.400-2.400 4.200 4" /><circle cx="13" cy="7.600" r="1" /></>,
  music: <><path d="M7.600 14.400V4.800l8-1.600v9.400" /><circle cx="5.700" cy="14.600" r="1.900" /><circle cx="13.700" cy="12.800" r="1.900" /></>,
  film: <><rect x="2.800" y="4" width="14.400" height="12" rx="2.200" /><path d="m8.400 7.600 4 2.400-4 2.400z" /></>,
  camera: <><path d="M2.800 8a1.700 1.700 0 0 1 1.700-1.700h1.800l1.300-2h4.800l1.300 2h1.800A1.700 1.700 0 0 1 17.200 8v6.300a1.700 1.700 0 0 1-1.700 1.700h-11a1.700 1.700 0 0 1-1.700-1.700z" /><circle cx="10" cy="10.900" r="2.700" /></>,
  bluetooth: <path d="m5.600 6.400 8.600 7.200L10 17V3l4.200 3.400-8.600 7.200" />,
  contrast: <><circle cx="10" cy="10" r="7" /><path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" /></>,
  trash: <path d="M3.600 5.600h12.800M8 5.400V3.400h4v2M5 5.800l.8 9.800a1.500 1.500 0 0 0 1.500 1.400h5.400a1.500 1.500 0 0 0 1.500-1.400l.8-9.800M8.400 8.600v5.200M11.600 8.600v5.200" />,
  chevronLeft: <path d="M12 4.600 6.800 10l5.200 5.400" />,
  chevronRight: <path d="M8 4.600 13.200 10 8 15.400" />
} satisfies Record<string, ReactNode>

export type SymbolName = keyof typeof strokes

export function Symbol({ name, size = 16 }: { name: SymbolName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {strokes[name]}
    </svg>
  )
}

export const AppleLogo = ({ size = 15 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
    <path d="M12.152 6.896c-.948 0-2.415-1.078-3.960-1.040-2.040.027-3.910 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.090 1.013 1.454 2.208 3.090 3.792 3.039 1.520-.065 2.090-.987 3.935-.987 1.831 0 2.350.987 3.960.948 1.637-.026 2.676-1.480 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.220-4.857-.026-3.040 2.480-4.494 2.597-4.559-1.429-2.090-3.623-2.324-4.390-2.376-2-.156-3.675 1.090-4.610 1.090zM15.530 3.830c.843-1.012 1.400-2.427 1.245-3.830-1.207.052-2.662.805-3.532 1.818-.780.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701" />
  </svg>
)

export const Wifi = ({ off, size = 17 }: { off?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.100" opacity={off ? 0.4 : 1} aria-hidden>
    <path d="M1.900 7.700a11.500 11.500 0 0 1 16.200 0M4.700 10.700a7.500 7.500 0 0 1 10.600 0" />
    <path d="M10 16.600 7 13.400a4.300 4.300 0 0 1 6 0z" fill="currentColor" stroke="none" />
  </svg>
)

export const Speaker = ({ level, muted, size = 17 }: { level: number; muted?: boolean; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.600" strokeLinecap="round" aria-hidden>
    <path d="M2.200 8.200a.8.800 0 0 1 .8-.8h2.200l3.400-3a.6.600 0 0 1 1 .5v10.200a.6.600 0 0 1-1 .5l-3.400-3H3a.8.800 0 0 1-.8-.8z" fill="currentColor" stroke="none" />
    {muted || level <= 0 ? (
      <path d="m12.600 7.800 4.400 4.400M17 7.800l-4.400 4.400" />
    ) : (
      <>
        <path d="M12 7.800a3.300 3.300 0 0 1 0 4.400" />
        <path d="M14.200 5.800a6.200 6.200 0 0 1 0 8.400" opacity={level > 0.33 ? 1 : 0.3} />
        <path d="M16.400 3.900a9 9 0 0 1 0 12.200" opacity={level > 0.66 ? 1 : 0.3} />
      </>
    )}
  </svg>
)

export const Battery = ({ percent, charging }: { percent: number; charging: boolean }) => (
  <svg width="27" height="13" viewBox="0 0 27 13" aria-hidden>
    <rect x=".6" y=".6" width="22.800" height="11.800" rx="3.700" fill="none" stroke="currentColor" strokeWidth="1.100" opacity=".45" />
    <path d="M24.800 4.300v4.400c.9-.3 1.500-1.200 1.500-2.200s-.6-1.900-1.500-2.200z" fill="currentColor" opacity=".5" />
    <rect x="2.200" y="2.200" width={Math.max(2, 19.600 * (percent / 100))} height="8.600" rx="2.300" fill={charging ? '#34c759' : percent <= 20 ? '#ff453a' : 'currentColor'} />
    {charging && <path d="M12.900 1.700 8.900 7h2.700l-1 4.300 4.100-5.400h-2.800z" fill="#fff" stroke="#1a1a1a" strokeWidth=".5" />}
  </svg>
)

type GlyphPath = 'play' | 'next' | 'previous'
const glyphs: Record<GlyphPath, string> = {
  play: 'M3 4.500v11a.9.900 0 0 0 1.400.8l7-5.500a1 1 0 0 0 0-1.600l-7-5.500A.9.900 0 0 0 3 4.500zM14 4h1.600v12H14zM17.400 4H19v12h-1.600z',
  next: 'M2 5v10a.7.700 0 0 0 1.100.6L10 10.700V15a.7.700 0 0 0 1.100.6l7-5a.8.800 0 0 0 0-1.200l-7-5A.7.700 0 0 0 10 5v4.300L3.100 4.400A.7.700 0 0 0 2 5z',
  previous: 'M18 5v10a.7.700 0 0 1-1.100.6L10 10.700V15a.7.700 0 0 1-1.100.6l-7-5a.8.800 0 0 1 0-1.200l7-5A.7.700 0 0 1 10 5v4.300l6.900-4.900A.7.700 0 0 1 18 5z'
}
export const Glyph = ({ name, size = 18 }: { name: GlyphPath; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="currentColor" aria-hidden><path d={glyphs[name]} /></svg>
)
