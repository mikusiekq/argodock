import { locale } from '../../shared/i18n'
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
  <Plate from="#eceef2" to="#a4a8b1">
    <g transform="translate(50 50)" fill="none" stroke="#4a4d55">
      {Array.from({ length: 36 }, (_, i) => (
        <path key={i} d="M0-35.5v5" strokeWidth="3" strokeLinecap="round" transform={`rotate(${i * 10})`} />
      ))}
      <circle r="28.5" strokeWidth="5" />
      <circle r="19.5" strokeWidth="1.6" opacity=".45" />
      {[30, 150, 270].map((a) => <path key={a} d="M7 0h20" strokeWidth="5" transform={`rotate(${a})`} />)}
      <circle r="7.500" strokeWidth="4.600" />
    </g>
  </Plate>
)

const Calculator = () => (
  <Plate from="#4a4b50" to="#1d1e21">
    <rect x="18" y="13" width="64" height="16" rx="5" fill="#fff" opacity=".16" />
    <path d="M65 21h10" stroke="#fff" strokeWidth="3.600" strokeLinecap="round" />
    {Array.from({ length: 16 }, (_, i) => (
      <circle key={i} cx={25.500 + (i % 4) * 16.300} cy={40 + Math.floor(i / 4) * 14.200} r="6" fill={i % 4 === 3 ? '#ff9f0a' : i < 4 ? '#c9cbd1' : '#8a8c93'} />
    ))}
  </Plate>
)

const Notes = () => (
  <Plate from="#ffffff" to="#f1f0ec">
    <path d="M0 0h100v28H0z" fill="#ffd22e" />
    <path d="M0 27.500h100" stroke="#e0a800" strokeWidth="1" />
    <path d="M9 34h84" stroke="#b4b1a8" strokeWidth="2.400" strokeDasharray="0 4.600" strokeLinecap="round" />
    <path d="M4 50h92M4 65h92M4 80h92" stroke="#cfccc4" strokeWidth="1.700" />
  </Plate>
)

const Terminal = () => (
  <Plate from="#f3f4f6" to="#a9adb6">
    <path d={SQUIRCLE} fill="#17181c" transform="translate(50 50) scale(.88) translate(-50 -50)" />
    <path d="m23 27 10 7.500-10 7.500M37 44h13" fill="none" stroke="#fff" strokeWidth="4.200" strokeLinecap="round" strokeLinejoin="round" />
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
        {petals.map((c, i) => <rect key={c} x="-10.500" y="-37.500" width="21" height="32" rx="10.500" fill={c} opacity=".86" transform={`rotate(${i * 45})`} />)}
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
        {now.toLocaleDateString(locale(), { weekday: 'short' }).replace('.', '')}
      </text>
      <text x="50" y="78" textAnchor="middle" fontSize="48" fontWeight="400" fill="#1c1c1e">{now.getDate()}</text>
    </Plate>
  )
}

const Music = () => (
  <Plate from="#ff6478" to="#f5203f">
    <path d="M40 33.500 67 27v34" fill="none" stroke="#fff" strokeWidth="5" strokeLinejoin="round" />
    <path d="M37.500 32.500a3 3 0 0 1 2.300-2.900l26-6.200a3 3 0 0 1 3.700 2.900V37l-32 7.600z" fill="#fff" />
    <path d="M40 34v35" stroke="#fff" strokeWidth="5" />
    <ellipse cx="34" cy="69.500" rx="8.700" ry="7" fill="#fff" transform="rotate(-14 34 69.500)" />
    <ellipse cx="61" cy="62.500" rx="8.700" ry="7" fill="#fff" transform="rotate(-14 61 62.500)" />
  </Plate>
)

const Weather = () => (
  <Plate from="#1f6fe5" to="#7fcbff">
    <circle cx="38" cy="41" r="16.500" fill="#ffd426" />
    <path d="M38 75a13 13 0 0 1-1.500-25.900A18.500 18.500 0 0 1 72 51.400 12 12 0 0 1 72 75z" fill="#fff" fillOpacity=".94" />
  </Plate>
)

const Safari = () => {
  const id = useId()
  return (
    <Plate from="#ffffff" to="#e4e6ea">
      <defs><linearGradient id={`${id}s`} x2="0" y2="1"><stop stopColor="#1ccdfb" /><stop offset="1" stopColor="#1a62ee" /></linearGradient></defs>
      <circle cx="50" cy="50" r="38.500" fill={`url(#${id}s)`} />
      <g transform="translate(50 50)" stroke="#fff" strokeLinecap="round">
        {Array.from({ length: 60 }, (_, i) => (
          <path key={i} d={i % 5 ? 'M0-35.500v2.600' : 'M0-35.500v5.600'} strokeWidth={i % 5 ? 0.8 : 1.3} transform={`rotate(${i * 6})`} />
        ))}
      </g>
      <g transform="translate(50 50) rotate(45)">
        <path d="M0-31 5.600 0H-5.600z" fill="#ff3b30" />
        <path d="M0 31 5.600 0H-5.600z" fill="#fff" />
        <path d="M0-31V0H5.600zM0 31V0H5.600z" opacity=".13" />
      </g>
    </Plate>
  )
}

const News = () => (
  <Plate from="#ffffff" to="#f0f0f3">
    <path d="M20 21h23l37 58H57z" fill="#ff2d55" />
    <path d="M20 44v35h22.500z" fill="#ff6a83" />
    <path d="M80 56V21H57.500z" fill="#ff6a83" />
  </Plate>
)

const Stickies = () => (
  <Plate from="#8fd0ff" to="#62b4f5">
    <path d="M0 23h100v80H0z" fill="#ff9fc0" />
    <path d="M0 23h100" stroke="#000" strokeOpacity=".12" strokeWidth="1.500" />
    <path d="M0 37h100v66H0z" fill="#ffe36b" />
    <path d="M0 37h100" stroke="#000" strokeOpacity=".12" strokeWidth="1.500" />
    <path d="M22 53h56M22 65h56M22 77h34" stroke="#a8860f" strokeWidth="3.600" strokeLinecap="round" opacity=".75" />
  </Plate>
)

const Screenshot = () => (
  <Plate from="#5b606b" to="#24262c">
    <rect x="20" y="23" width="60" height="54" rx="9" fill="none" stroke="#fff" strokeWidth="3.200" strokeDasharray="7.500 5.600" strokeLinecap="round" />
    <path d="M34 45a4 4 0 0 1 4-4h4l3-4.500h10l3 4.500h4a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H38a4 4 0 0 1-4-4z" fill="#fff" />
    <circle cx="50" cy="51.500" r="7" fill="none" stroke="#33363d" strokeWidth="3" />
  </Plate>
)

const Activity = () => (
  <Plate from="#33363d" to="#0c0d10">
    <path d="M0 30h100M0 50h100M0 70h100M25 0v100M50 0v100M75 0v100" stroke="#fff" strokeOpacity=".1" strokeWidth="1" />
    <path d="M4 54h21l6-12 8 32 11-50 9 44 6-14h31" fill="none" stroke="#3ee06a" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
  </Plate>
)

const Freeform = () => (
  <Plate from="#ffffff" to="#eceef2">
    <g fill="none" strokeWidth="8" strokeLinecap="round">
      <path d="M19 62c2-24 17-37 25-29s-14 30-5 36" stroke="#ffb800" />
      <path d="M39 69c10 6 17-26 29-30" stroke="#ff4f6d" />
      <path d="M68 39c13-3 9 14 3 21s4 14 12 6" stroke="#1d8dff" />
    </g>
  </Plate>
)

const Phone = () => (
  <Plate from="#5cc3ff" to="#1c6cf2">
    <rect x="33" y="17" width="34" height="66" rx="9.500" fill="#10131a" stroke="#fff" strokeWidth="3" />
    <rect x="37.500" y="21.500" width="25" height="57" rx="5.500" fill="#d6ecff" />
    <rect x="44" y="24.500" width="12" height="3.800" rx="1.900" fill="#10131a" />
    <path d="M45 74.500h10" stroke="#10131a" strokeWidth="1.800" strokeLinecap="round" />
  </Plate>
)

const Clock = () => (
  <Plate from="#3a3b40" to="#0d0e10">
    <circle cx="50" cy="50" r="37" fill="#fff" />
    {Array.from({ length: 12 }, (_, i) => {
      const a = ((i + 1) / 6) * Math.PI
      return <text key={i} x={50 + Math.sin(a) * 29.500} y={53.200 - Math.cos(a) * 29.500} textAnchor="middle" fontSize="9" fontWeight="600" fill="#1c1c1e">{i + 1}</text>
    })}
    <path d="M50 50 35.500 40.500M50 50l13.500-21" stroke="#1c1c1e" strokeWidth="3.400" strokeLinecap="round" />
    <path d="M50 43v33" stroke="#ff9f0a" strokeWidth="1.500" strokeLinecap="round" />
    <circle cx="50" cy="50" r="2.700" fill="#ff9f0a" />
  </Plate>
)

const Maps = () => (
  <Plate from="#8be07a" to="#5cc45c">
    <path d="M58 0h42v46C80 44 64 26 58 0z" fill="#5cc3ff" />
    <path d="M0 60 100 84v20H0z" fill="#f4f1e8" />
    <path d="M27-4c0 40 10 62 46 108" fill="none" stroke="#fff" strokeWidth="17" />
    <path d="M27-4c0 40 10 62 46 108" fill="none" stroke="#ffd02e" strokeWidth="11" />
    <path d="M-4 48 104 72" stroke="#fff" strokeWidth="8" />
    <circle cx="57" cy="55" r="17" fill="#1d7cf5" stroke="#fff" strokeWidth="3" />
    <path d="m57 44 8.500 20-8.500-4.500-8.500 4.500z" fill="#fff" />
  </Plate>
)

const VoiceMemos = () => (
  <Plate from="#2e2f34" to="#08090a">
    {[7, 14, 24, 42, 30, 54, 36, 20, 30, 14, 7].map((h, i) => (
      <path key={i} d={`M${17 + i * 6.600} ${50 - h / 2}v${h}`} stroke={i < 6 ? '#ff453a' : '#fff'} strokeWidth="3.300" strokeLinecap="round" />
    ))}
  </Plate>
)

const Reminders = () => (
  <Plate from="#ffffff" to="#eff0f3">
    {['#1d8dff', '#ff9f0a', '#ff3b30'].map((c, i) => (
      <g key={c} transform={`translate(0 ${28 + i * 22})`}>
        <circle cx="25" r="7" fill="none" stroke={c} strokeWidth="2" /><circle cx="25" r="4.300" fill={c} />
        <path d="M40 0h40" stroke="#c4c6cc" strokeWidth="3.200" strokeLinecap="round" />
      </g>
    ))}
  </Plate>
)

const Contacts = () => (
  <Plate from="#f5f0e8" to="#d9cfc0">
    <path d="M86 0h14v100H86z" fill="#fff" opacity=".6" />
    {['#ff6a5c', '#ffb02e', '#4fc36a', '#3b9cff'].map((c, i) => <path key={c} d={`M86 ${16 + i * 18}h14v14H86z`} fill={c} />)}
    <circle cx="45" cy="41" r="13" fill="#8a8073" />
    <path d="M19 78c2-15 13-20.500 26-20.500S69 63 71 78z" fill="#8a8073" />
  </Plate>
)

const Camera = () => (
  <Plate from="#e9ebef" to="#9da2ac">
    <circle cx="50" cy="50" r="31" fill="#1b1d22" stroke="#fff" strokeOpacity=".7" strokeWidth="2.500" />
    <circle cx="50" cy="50" r="21" fill="#2c4d86" /><circle cx="50" cy="50" r="12.500" fill="#101624" />
    <circle cx="42" cy="41" r="5" fill="#fff" opacity=".7" /><circle cx="80" cy="20" r="3.600" fill="#34c759" />
  </Plate>
)

const Movies = () => (
  <Plate from="#3b3d44" to="#0b0c0e">
    <rect x="18" y="27" width="64" height="42" rx="7" fill="none" stroke="#fff" strokeWidth="4" />
    <path d="M37 77h26" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
    <path d="M44 39.500v17a1.500 1.500 0 0 0 2.300 1.300l13-8.500a1.500 1.500 0 0 0 0-2.600l-13-8.500a1.500 1.500 0 0 0-2.300 1.300z" fill="#fff" />
  </Plate>
)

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
  [/WindowsTerminal|\\cmd\.exe$/i, Terminal],
  [/Microsoft\.WindowsStore/i, Store],
  [/Windows\.Photos|OneDrive\.Photos/i, Photos],
  [/OutlookForWindows|windowscommunicationsapps.*mail/i, Mail],
  [/windowscommunicationsapps.*calendar/i, Calendar],
  [/^MSEdge$|\\msedge\.exe$/i, Safari],
  [/ZuneMusic|MediaPlayer32|\\wmplayer\.exe$/i, Music],
  [/ZuneVideo/i, Movies],
  [/BingWeather/i, Weather],
  [/BingNews/i, News],
  [/MicrosoftStickyNotes|OneNote\.MemoryPreview/i, Stickies],
  [/Microsoft\.ScreenSketch|\\SnippingTool\.exe$/i, Screenshot],
  // Menedżer zadań nie ma w menu Start czytelnej nazwy, tylko numer nadany przez Windows.
  [/846A7258-BB71-B472-2A5B-7957CFEA7BA8|\\Taskmgr\.exe$/i, Activity],
  [/Microsoft\.Paint_|\\mspaint\.exe$/i, Freeform],
  [/Microsoft\.YourPhone/i, Phone],
  [/WindowsAlarms/i, Clock],
  [/WindowsMaps/i, Maps],
  [/WindowsSoundRecorder/i, VoiceMemos],
  [/Microsoft\.Todos/i, Reminders],
  [/Microsoft\.People/i, Contacts],
  [/WindowsCamera/i, Camera]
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
