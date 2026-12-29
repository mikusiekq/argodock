import type { Language } from './i18n'

export interface Settings {
  /** Jak w Windows albo wybrany na stałe. */
  language: 'system' | Language
  theme: 'system' | 'light' | 'dark'
  /** Kolor zaznaczeń w menu, na biurku i w panelach. */
  accent: string
  /** Krycie szkła: 0 to samo załamanie światła, 0.5 wygląd domyślny, 1 prawie pełne tło. */
  glassDensity: number
  /** Otwarte aplikacje, których nie przypięto do Docka. */
  dockRunning: boolean
  dockDots: boolean
  dockLabels: boolean
  dockBounce: boolean
  dockDownloads: boolean
  dockTrash: boolean
  /** Kliknięcie ikony aplikacji, która jest na wierzchu, chowa jej okna. */
  clickMinimizes: boolean
  barMenus: boolean
  barNetwork: boolean
  barSound: boolean
  barSearch: boolean
  /** Klawisze głośności pokazują szklany suwak zamiast dymka Windows. */
  volumeHud: boolean
  clockDate: boolean
  clockSeconds: boolean
  animationSpeed: 'slow' | 'normal' | 'fast'
  /** Ile sekund baner zostaje na ekranie. */
  bannerTime: number
  bannerContent: boolean
  desktopIconSize: number
  desktopSide: 'left' | 'right'
  iconSize: number
  magnify: boolean
  /** Maksymalny rozmiar ikony pod kursorem, w pikselach. */
  magnifiedSize: number
  /** Kiedy chować Dock: nigdy, gdy zasłania go okno aplikacji, albo zawsze. */
  hideDock: 'never' | 'apps' | 'always'
  allDisplays: boolean
  reserveSpace: boolean
  hideTaskbar: boolean
  notifications: boolean
  doNotDisturb: boolean
  /** Paski tytułu z trzema przyciskami na zwykłych oknach Windows. */
  titleBars: boolean
  /** Okno wpada do ikony w Docku przy minimalizowaniu. */
  windowAnimations: boolean
  desktopIcons: boolean
  /** Czy na biurku pokazywać też skróty do aplikacji, a nie tylko pliki i foldery. */
  desktopApps: boolean
  barBackground: boolean
  liveGlass: boolean
  openAtLogin: boolean
  /** Klawisz Windows otwiera panel aplikacji zamiast menu Start. */
  winKey: boolean
  /** Sprawdzanie i instalowanie nowych wersji bez pytania. */
  autoUpdate: boolean
}

export interface UpdateState {
  status: 'idle' | 'checking' | 'current' | 'downloading' | 'ready' | 'installing' | 'error'
  version?: string
}

/** Położenie kursora względem okna i stan myszy widziany przez główny proces. */
export interface CursorState {
  x: number
  y: number
  inside: boolean
  down: boolean
  catching: boolean
}

export interface DockApp {
  id: string
  name: string
  aumid?: string
  path?: string
  exe?: string
}

export interface RunningWindow {
  hwnd: number
  title: string
  minimized: boolean
}

export interface RunningApp extends DockApp {
  windows: RunningWindow[]
}

export interface AppState {
  settings: Settings
  pinned: DockApp[]
  running: RunningApp[]
  active: { id: string; name: string }
  trashFull: boolean
  volume: { level: number; muted: boolean } | null
  battery: { percent: number; charging: boolean } | null
  dark: boolean
  language: Language
  firstRun: boolean
  /** Najczęściej otwierane aplikacje. */
  suggested: string[]
  version: string
  update: UpdateState
}

/** Identyfikatory stałych elementów Docka. */
export const FINDER = 'finder'
export const LAUNCHER = 'apps'
export const DOWNLOADS = 'downloads'
export const TRASH = 'trash'

export type SystemCommand =
  | 'about' | 'settings' | 'store' | 'taskmgr' | 'sleep' | 'restart' | 'shutdown' | 'lock' | 'logout'
  | 'network' | 'bluetooth' | 'sound' | 'battery' | 'date' | 'screenshot' | 'quit'

export type Folder = 'home' | 'desktop' | 'documents' | 'downloads' | 'pictures' | 'music' | 'videos'

export type Action =
  | { type: 'open'; id: string }
  | { type: 'newWindow'; id: string }
  | { type: 'focusWindow'; hwnd: number }
  | { type: 'quitApp'; id: string }
  | { type: 'pin'; app: DockApp; index?: number }
  | { type: 'unpin'; id: string }
  | { type: 'reorder'; ids: string[] }
  | { type: 'settings'; patch: Partial<Settings> }
  | { type: 'system'; command: SystemCommand }
  | { type: 'folder'; folder: Folder }
  | { type: 'keys'; codes: number[] }
  | { type: 'window'; op: 'minimize' | 'maximize' | 'close' }
  | { type: 'volume'; level: number }
  | { type: 'toggleDark' }
  | { type: 'emptyTrash' }
  | { type: 'trashFiles'; paths: string[] }
  | { type: 'addPaths'; paths: string[]; index: number }
  | { type: 'pickApp' }
  | { type: 'launcher' }
  | { type: 'openSettings' | 'settingsReset' }
  | { type: 'desktopOpen' | 'desktopReveal' | 'desktopNextDisplay'; path: string }
  | { type: 'desktopPlace'; path: string; x: number; y: number }
  | { type: 'desktopArrange' }
  | { type: 'notificationOpen' | 'notificationDismiss'; id: number }
  | { type: 'notificationsClear' }
  | { type: 'updateCheck' | 'updateInstall' }

export interface NotificationItem {
  id: number
  appId: string
  app: string
  title: string
  body: string
  image?: string
  time: number
}

/**
 * hold: zdjęcie leży dokładnie na oknie, więc można je schować bez mignięcia; minimize: wpada do ikony;
 * restore: wychodzi z ikony i zostaje na miejscu okna; release: zdjęcie znika.
 */
export type GenieStep = 'hold' | 'minimize' | 'restore' | 'release'

/** Zdjęcie okna do animacji. Piksele w kolejności BGRA. */
export interface GenieShot {
  hwnd: number
  app: string
  width: number
  height: number
  pixels: Uint8Array
  /** Część zdjęcia zajęta przez okno, bez niewidocznej ramki: lewo, góra, prawo, dół (0..1). */
  crop: [number, number, number, number]
  rounded: boolean
  rect: { x: number; y: number; width: number; height: number }
}

export type TitleBarOp = 'close' | 'minimize' | 'maximize' | 'focus' | 'drag' | 'menu'

export interface TitleBarState {
  title: string
  language: Language
  active: boolean
  maximized: boolean
  dark: boolean
  canMinimize: boolean
  canMaximize: boolean
  canClose: boolean
}

export interface DesktopItem {
  path: string
  name: string
  kind: 'app' | 'folder' | 'image' | 'file'
  /** Klucz ikony. Zawiera czas zmiany pliku, więc podmieniony plik dostaje nową ikonę. */
  icon: string
}

export interface DesktopState {
  items: DesktopItem[]
  /** Brak x i y oznacza automatyczne ułożenie. */
  places: Record<string, { display: number; x?: number; y?: number }>
  displays: number
}

export interface IconImage {
  url: string
  /** Ikona sama wypełnia kwadrat, więc nie potrzebuje płytki pod spodem. */
  fullBleed: boolean
  /** Prawie biała ikona, która na jasnej płytce byłaby niewidoczna. */
  pale: boolean
}

export interface GlassSource {
  /** Identyfikator źródła dla getUserMedia albo null, gdy szkło ma używać tapety. */
  screen: string | null
  wallpaper: string | null
  /** Pozycja okna względem monitora oraz rozmiar monitora, w pikselach CSS. */
  offsetX: number
  offsetY: number
  screenWidth: number
  screenHeight: number
}

export interface Bridge {
  getState(): Promise<AppState>
  onState(cb: (s: AppState) => void): () => void
  act(action: Action): void
  icon(id: string): Promise<IconImage | null>
  installedApps(): Promise<DockApp[]>
  glassSource(): Promise<GlassSource>
  onGlassChanged(cb: () => void): () => void
  onVisible(cb: (visible: boolean) => void): () => void
  onNotifications(cb: (list: NotificationItem[]) => void): () => void
  onBanner(cb: (item: NotificationItem) => void): () => void
  /** Zmieniono głośność klawiszem. */
  onVolume(cb: () => void): () => void
  onTitleBar(cb: (state: TitleBarState) => void): () => void
  titleBar(op: TitleBarOp): void
  onGenieLoad(cb: (shot: GenieShot) => void): () => void
  onGeniePlay(cb: (play: { hwnd: number; step: GenieStep }) => void): () => void
  genieReady(hwnd: number): void
  genieDone(hwnd: number): void
  onDesktop(cb: (state: DesktopState & { displayId: number }) => void): () => void
  /** Czy na tym monitorze jakieś okno zachodzi na miejsce Docka. */
  onCovered(cb: (covered: boolean) => void): () => void
  /** Czy okno ma łapać mysz (true), czy przepuszczać ją do okien pod spodem. */
  interactive(on: boolean): void
  popup(open: boolean): void
  keyboard(on: boolean): void
  onCursor(cb: (cursor: CursorState) => void): () => void
  onDismiss(cb: () => void): () => void
  /** Prośba o otwarcie głównego panelu okna: listy aplikacji w Docku. */
  onSummon(cb: () => void): () => void
  pathForFile(file: File): string
}

export interface SetupInfo {
  mode: 'install' | 'update' | 'uninstall'
  target: string
  version: string
  /** Aktualizacja uruchomiona przez program: bez pytania, a na koniec sam się otwiera. */
  auto: boolean
  language: Language
}
export interface SetupOptions {
  /** Skrót na pulpicie przy instalacji. */
  desktop: boolean
  /** Usunięcie ustawień przy odinstalowaniu. */
  settings: boolean
}
export interface SetupResult {
  error?: string
}
export interface SetupBridge {
  info(): Promise<SetupInfo>
  browse(): Promise<string>
  start(options: SetupOptions): Promise<SetupResult>
  onProgress(cb: (progress: number) => void): () => void
  open(): void
}

export const BAR_HEIGHT = 30
export const DOCK_GAP = 8
