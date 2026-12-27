import { useId, type ReactNode } from 'react'
import { DOWNLOADS, FINDER, LAUNCHER, TRASH } from '../../shared/types'
import { useIcon } from './hooks'

/** Superelipsa, czyli kształt ikon Apple. Zwykłe zaokrąglenie rogu wygląda przy niej kanciasto. */
const SQUIRCLE = (() => {
  const n = 5
  const points: string[] = []
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2
    const c = Math.cos(a)
    const s = Math.sin(a)
    const x = 50 + 46 * Math.sign(c) * Math.abs(c) ** (2 / n)
    const y = 50 + 46 * Math.sign(s) * Math.abs(s) ** (2 / n)
    points.push(`${x.toFixed(2)} ${y.toFixed(2)}`)
  }
  return `M${points.join('L')}Z`
})()

/** Wspólna baza: płytka, warstwowy połysk i świetlista krawędź jak w ikonach Tahoe. */
function Plate({ from, to, children }: { from: string; to: string; children: ReactNode }) {
  const id = useId()
  const ref = (name: string): string => `url(#${id}${name})`
  return (
    <svg viewBox="0 0 100 100" className="icon-art" aria-hidden>
      <defs>
        <linearGradient id={`${id}bg`} x2="0" y2="1"><stop stopColor={from} /><stop offset="1" stopColor={to} /></linearGradient>
        <linearGradient id={`${id}rim`} x1=".15" x2=".85" y2="1">
          <stop stopColor="#fff" stopOpacity=".95" /><stop offset=".35" stopColor="#fff" stopOpacity=".12" />
          <stop offset=".7" stopColor="#fff" stopOpacity=".08" /><stop offset="1" stopColor="#fff" stopOpacity=".6" />
        </linearGradient>
        <linearGradient id={`${id}sheen`} x2="0" y2="1"><stop stopColor="#fff" stopOpacity=".28" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <clipPath id={`${id}clip`}><path d={SQUIRCLE} /></clipPath>
      </defs>
      <path d={SQUIRCLE} fill={ref('bg')} />
      <g clipPath={ref('clip')}>
        {children}
        <path d={SQUIRCLE} fill={ref('sheen')} />
        <path d={SQUIRCLE} fill="none" stroke={ref('rim')} strokeWidth="2.400" />
      </g>
    </svg>
  )
}

const Finder = () => (
  <Plate from="#f4f9ff" to="#cfe3f8">
    <path d="M0 0h54c-7 15-10 31-10 47h11c-1 19 1 36 5 53H0z" fill="#1d8df5" />
    <path d="M0 0h54c-7 15-10 31-10 47h11c-1 19 1 36 5 53H0z" fill="#5fc0ff" opacity=".35" />
    <path d="M54 0c-7 15-10 31-10 47h11c-1 19 1 36 5 53" fill="none" stroke="#0b2f5c" strokeWidth="3.200" />
    <path d="M29 31v10M71 31v10M22 64c16 14 40 14 56 0" fill="none" stroke="#0b2f5c" strokeWidth="4.200" strokeLinecap="round" />
  </Plate>
)

const Launcher = () => {
  const colors = ['#ff5f57', '#ff9f0a', '#ffd60a', '#32d15c', '#40c8e0', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff375f']
  return (
    <Plate from="#fdfdff" to="#dfe3ea">
      {colors.map((c, i) => (
        <rect key={c} x={21 + (i % 3) * 21.500} y={21 + Math.floor(i / 3) * 21.500} width="15" height="15" rx="4.600" fill={c} />
      ))}
    </Plate>
  )
}

const Gear = () => (
  <Plate from="#a9adb6" to="#5f646e">
    <g transform="translate(50 50)" fill="none" stroke="#f3f4f6">
      {Array.from({ length: 24 }, (_, i) => (
        <path key={i} d="M0-33v5" strokeWidth="4.400" strokeLinecap="round" transform={`rotate(${i * 15})`} />
      ))}
      <circle r="26" strokeWidth="5" />
      {[90, 210, 330].map((a) => <path key={a} d="M8 0h17" strokeWidth="4.600" transform={`rotate(${a})`} />)}
      <circle r="8" strokeWidth="4.600" />
    </g>
  </Plate>
)

const Calculator = () => (
  <Plate from="#4a4b50" to="#1d1e21">
    <rect x="19" y="17" width="62" height="17" rx="5" fill="#fff" opacity=".16" />
    <path d="M62 25.500h12" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    {Array.from({ length: 12 }, (_, i) => (
      <circle key={i} cx={26 + (i % 4) * 16} cy={46 + Math.floor(i / 4) * 15.500} r="5.900" fill={i % 4 === 3 ? '#ff9f0a' : i < 4 ? '#c9cbd1' : '#8a8c93'} />
    ))}
  </Plate>
)

const Notes = () => (
  <Plate from="#ffffff" to="#eceae4">
    <path d="M0 0h100v29H0z" fill="#ffcc1f" />
    <path d="M0 29h100" stroke="#d9a400" strokeWidth="1.200" strokeDasharray="1.500 4" strokeLinecap="round" />
    <path d="M20 47h60M20 61h60M20 75h38" stroke="#b9b6ad" strokeWidth="3.600" strokeLinecap="round" />
  </Plate>
)

const Terminal = () => (
  <Plate from="#3d4047" to="#0f1013">
    <path d="m24 32 16 14-16 14M46 62h20" fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
  </Plate>
)

const Store = () => (
  <Plate from="#4cc4ff" to="#0a63f3">
    <path d="M53 26 33.500 60M47 26l19.500 34M22 60h34M65 60h13M29.500 67l-3.500 6M70.500 67l3.500 6" fill="none" stroke="#fff" strokeWidth="6.600" strokeLinecap="round" />
  </Plate>
)

const Photos = () => {
  const petals = ['#ff9500', '#ffcc00', '#9bd72a', '#2fc271', '#2aa7e8', '#5b6ff0', '#b14fd8', '#fb3f5e']
  return (
    <Plate from="#ffffff" to="#eef0f4">
      <g transform="translate(50 50)" style={{ mixBlendMode: 'multiply' }}>
        {petals.map((c, i) => <rect key={c} x="-9.500" y="-34" width="19" height="29" rx="9.500" fill={c} opacity=".86" transform={`rotate(${i * 45})`} />)}
      </g>
    </Plate>
  )
}

const Mail = () => (
  <Plate from="#3fc0ff" to="#1467f2">
    <rect x="17" y="28" width="66" height="45" rx="9" fill="#fff" />
    <path d="m20 33 25.500 23a6.500 6.500 0 0 0 9 0L80 33M21 70l20-18M79 70 59 52" fill="none" stroke="#2a83f5" strokeWidth="3.200" strokeLinecap="round" />
  </Plate>
)

const Calendar = () => {
  const now = new Date()
  return (
    <Plate from="#ffffff" to="#eff0f3">
      <text x="50" y="33" textAnchor="middle" fontSize="17" fontWeight="600" fill="#ff3b30">
        {now.toLocaleDateString('pl', { weekday: 'short' }).replace('.', '')}
      </text>
      <text x="50" y="78" textAnchor="middle" fontSize="48" fontWeight="400" fill="#1c1c1e">{now.getDate()}</text>
    </Plate>
  )
}

const Trash = ({ full }: { full: boolean }) => {
  const id = useId()
  return (
    <svg viewBox="0 0 100 100" className="icon-art" aria-hidden>
      <defs>
        <linearGradient id={`${id}b`} x2="1"><stop stopColor="#fff" stopOpacity=".85" /><stop offset=".22" stopColor="#dfe6ee" stopOpacity=".5" /><stop offset=".75" stopColor="#dfe6ee" stopOpacity=".42" /><stop offset="1" stopColor="#fff" stopOpacity=".8" /></linearGradient>
      </defs>
      {full && (
        <g stroke="#c9ced6" strokeWidth=".8">
          <path d="m27 27 15-14 14 12-8 14z" fill="#fff" /><path d="m46 22 17-9 10 15-16 9z" fill="#eef1f5" />
          <path d="m30 40 18-12 20 6 3 22-34 8z" fill="#fafbfc" /><path d="m36 58 20-14 12 16-10 20-20-2z" fill="#eceff3" />
        </g>
      )}
      <path d="M20 24h60l-6.500 62a8 8 0 0 1-8 7h-31a8 8 0 0 1-8-7z" fill={`url(#${id}b)`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.200" />
      <path d="m33 34 3.500 50M44.500 34l1.200 50M55.500 34l-1.200 50M67 34l-3.500 50" stroke="#8d99a8" strokeOpacity=".5" strokeWidth="2.200" strokeLinecap="round" />
      <ellipse cx="50" cy="24" rx="31" ry="6" fill="none" stroke="#fff" strokeWidth="3" />
      <ellipse cx="50" cy="24" rx="31" ry="6" fill="#aeb8c4" fillOpacity={full ? 0 : 0.35} stroke="#9aa5b3" strokeOpacity=".6" strokeWidth=".8" />
    </svg>
  )
}

const Downloads = () => <FolderArt><path d="M50 46v22M41 60l9 9 9-9" fill="none" stroke="#1779c9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" /></FolderArt>

export const FolderArt = ({ children }: { children?: ReactNode }) => (
  <svg viewBox="0 0 100 100" className="icon-art" aria-hidden>
    <defs>
      <linearGradient id="folderBack" x2="0" y2="1"><stop stopColor="#4fb4f5" /><stop offset="1" stopColor="#2b8fe0" /></linearGradient>
      <linearGradient id="folderFront" x2="0" y2="1"><stop stopColor="#9addff" /><stop offset="1" stopColor="#4bb3f7" /></linearGradient>
    </defs>
    <path d="M7 24a7 7 0 0 1 7-7h20c3 0 5 1 7 3l4 4h41a7 7 0 0 1 7 7v44H7z" fill="url(#folderBack)" />
    <path d="M7 41a7 7 0 0 1 7-7h72a7 7 0 0 1 7 7v36a8 8 0 0 1-8 8H15a8 8 0 0 1-8-8z" fill="url(#folderFront)" />
    <path d="M8.500 41a5.500 5.500 0 0 1 5.500-5.500h72a5.500 5.500 0 0 1 5.500 5.500" fill="none" stroke="#fff" strokeOpacity=".75" strokeWidth="1.600" />
    {children}
  </svg>
)

const art: [RegExp, () => ReactNode][] = [
  [/immersivecontrolpanel|SystemToast/i, Gear],
  [/WindowsCalculator/i, Calculator],
  [/WindowsNotepad|\\notepad\.exe$/i, Notes],
  [/WindowsTerminal/i, Terminal],
  [/Microsoft\.WindowsStore/i, Store],
  [/Windows\.Photos|OneDrive\.Photos/i, Photos],
  [/OutlookForWindows|windowscommunicationsapps.*mail/i, Mail],
  [/windowscommunicationsapps.*calendar/i, Calendar]
]

export function AppIcon({ id, trashFull = false, visible = true }: { id: string; trashFull?: boolean; visible?: boolean }) {
  if (id === FINDER || id === 'Microsoft.Windows.Explorer') return <Finder />
  if (id === LAUNCHER) return <Launcher />
  if (id === TRASH) return <Trash full={trashFull} />
  if (id === DOWNLOADS) return <Downloads />
  const Drawn = art.find(([pattern]) => pattern.test(id))?.[1]
  return Drawn ? <Drawn /> : <ProgramIcon id={id} visible={visible} />
}

/** Ikony spoza systemu dostają jasną płytkę, tak samo jak niedostosowane aplikacje w Tahoe. */
export function ProgramIcon({ id, visible = true }: { id: string; visible?: boolean }) {
  const icon = useIcon(id, visible)
  const [from, to] = icon?.pale && !icon.fullBleed ? ['#55585f', '#1c1d20'] : ['#ffffff', '#dde1e8']
  return (
    <Plate from={from} to={to}>
      {icon && (icon.fullBleed ? (
        <image href={icon.url} x="3.500" y="3.500" width="93" height="93" preserveAspectRatio="xMidYMid slice" />
      ) : (
        <image href={icon.url} x="19" y="19" width="62" height="62" />
      ))}
    </Plate>
  )
}
