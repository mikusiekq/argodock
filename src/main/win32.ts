/**
 * Cienka warstwa nad Windows API. Wszystko, czego Electron sam nie potrafi:
 * lista okien, aktywacja, rezerwacja miejsca na ekranie, ikony aplikacji, głośność.
 */
import koffi, { type TypeObject } from 'koffi'

type Ptr = number | bigint

const user32 = koffi.load('user32.dll')
const kernel32 = koffi.load('kernel32.dll')
const shell32 = koffi.load('shell32.dll')
const gdi32 = koffi.load('gdi32.dll')
const ole32 = koffi.load('ole32.dll')
const dwmapi = koffi.load('dwmapi.dll')

const RECT = koffi.struct('RECT', { left: 'int32', top: 'int32', right: 'int32', bottom: 'int32' })
const SIZE = koffi.struct('SIZE', { cx: 'int32', cy: 'int32' })
const APPBARDATA = koffi.struct('APPBARDATA', {
  cbSize: 'uint32',
  hWnd: 'intptr',
  uCallbackMessage: 'uint32',
  uEdge: 'uint32',
  rc: RECT,
  lParam: 'intptr'
})
const POWER = koffi.struct('SYSTEM_POWER_STATUS', {
  ACLineStatus: 'uint8',
  BatteryFlag: 'uint8',
  BatteryLifePercent: 'uint8',
  SystemStatusFlag: 'uint8',
  BatteryLifeTime: 'uint32',
  BatteryFullLifeTime: 'uint32'
})
const POINT = koffi.struct('POINT', { x: 'int32', y: 'int32' })
const RECYCLE = koffi.struct('SHQUERYRBINFO', { cbSize: 'uint32', i64Size: 'int64', i64NumItems: 'int64' })
const EnumProc = koffi.proto('int __stdcall EnumProc(intptr hwnd, intptr lParam)')

const EnumWindows = user32.func('__stdcall', 'EnumWindows', 'int', [koffi.pointer(EnumProc), 'intptr'])
const IsWindowVisible = user32.func('__stdcall', 'IsWindowVisible', 'int', ['intptr'])
const IsIconic = user32.func('__stdcall', 'IsIconic', 'int', ['intptr'])
const IsZoomed = user32.func('__stdcall', 'IsZoomed', 'int', ['intptr'])
const GetWindow = user32.func('__stdcall', 'GetWindow', 'intptr', ['intptr', 'uint32'])
const GetWindowLong = user32.func('__stdcall', 'GetWindowLongW', 'int32', ['intptr', 'int'])
const GetWindowText = user32.func('__stdcall', 'GetWindowTextW', 'int', ['intptr', 'void *', 'int'])
const GetClassName = user32.func('__stdcall', 'GetClassNameW', 'int', ['intptr', 'void *', 'int'])
const GetWindowThreadProcessId = user32.func('__stdcall', 'GetWindowThreadProcessId', 'uint32', ['intptr', 'void *'])
const GetForegroundWindow = user32.func('__stdcall', 'GetForegroundWindow', 'intptr', [])
const SetForegroundWindow = user32.func('__stdcall', 'SetForegroundWindow', 'int', ['intptr'])
const ShowWindow = user32.func('__stdcall', 'ShowWindow', 'int', ['intptr', 'int'])
const PostMessage = user32.func('__stdcall', 'PostMessageW', 'int', ['intptr', 'uint32', 'intptr', 'intptr'])
const GetWindowRect = user32.func('__stdcall', 'GetWindowRect', 'int', ['intptr', koffi.out(koffi.pointer(RECT))])
const FindWindowEx = user32.func('__stdcall', 'FindWindowExW', 'intptr', ['intptr', 'intptr', 'str16', 'str16'])
const GetAsyncKeyState = user32.func('__stdcall', 'GetAsyncKeyState', 'int16', ['int'])
const keybdEvent = user32.func('__stdcall', 'keybd_event', 'void', ['uint8', 'uint8', 'uint32', 'intptr'])
const LockWorkStation = user32.func('__stdcall', 'LockWorkStation', 'int', [])
const SystemParametersInfo = user32.func('__stdcall', 'SystemParametersInfoW', 'int', ['uint32', 'uint32', 'void *', 'uint32'])
const SendMessageTimeout = user32.func('__stdcall', 'SendMessageTimeoutW', 'intptr', [
  'intptr', 'uint32', 'intptr', 'str16', 'uint32', 'uint32', 'void *'
])
const HitTest = user32.func('__stdcall', 'SendMessageTimeoutW', 'intptr', ['intptr', 'uint32', 'intptr', 'intptr', 'uint32', 'uint32', 'void *'])
const GetDpiForWindow = user32.func('__stdcall', 'GetDpiForWindow', 'uint32', ['intptr'])
const SetWindowLongPtr = user32.func('__stdcall', 'SetWindowLongPtrW', 'intptr', ['intptr', 'int', 'intptr'])
const SetWindowPos = user32.func('__stdcall', 'SetWindowPos', 'int', ['intptr', 'intptr', 'int', 'int', 'int', 'int', 'uint32'])
const GetFileAttributes = kernel32.func('__stdcall', 'GetFileAttributesW', 'uint32', ['str16'])
const GetTitleBarInfo = user32.func('__stdcall', 'GetTitleBarInfo', 'int', ['intptr', 'void *'])
const ClientToScreen = user32.func('__stdcall', 'ClientToScreen', 'int', ['intptr', koffi.inout(koffi.pointer(POINT))])
const SetLayeredWindowAttributes = user32.func('__stdcall', 'SetLayeredWindowAttributes', 'int', ['intptr', 'uint32', 'uint8', 'uint32'])
const PrintWindow = user32.func('__stdcall', 'PrintWindow', 'int', ['intptr', 'intptr', 'uint32'])
const CreateCompatibleDC = gdi32.func('__stdcall', 'CreateCompatibleDC', 'intptr', ['intptr'])
const DeleteDC = gdi32.func('__stdcall', 'DeleteDC', 'int', ['intptr'])
const CreateCompatibleBitmap = gdi32.func('__stdcall', 'CreateCompatibleBitmap', 'intptr', ['intptr', 'int', 'int'])
const SelectObject = gdi32.func('__stdcall', 'SelectObject', 'intptr', ['intptr', 'intptr'])
const BitBlt = gdi32.func('__stdcall', 'BitBlt', 'int', ['intptr', 'int', 'int', 'int', 'int', 'intptr', 'int', 'int', 'uint32'])
const GetDC = user32.func('__stdcall', 'GetDC', 'intptr', ['intptr'])
const ReleaseDC = user32.func('__stdcall', 'ReleaseDC', 'int', ['intptr', 'intptr'])

const OpenProcess = kernel32.func('__stdcall', 'OpenProcess', 'intptr', ['uint32', 'int', 'uint32'])
const CloseHandle = kernel32.func('__stdcall', 'CloseHandle', 'int', ['intptr'])
const QueryFullProcessImageName = kernel32.func('__stdcall', 'QueryFullProcessImageNameW', 'int', ['intptr', 'uint32', 'void *', 'void *'])
const GetApplicationUserModelId = kernel32.func('__stdcall', 'GetApplicationUserModelId', 'int32', ['intptr', 'void *', 'void *'])
const GetSystemPowerStatus = kernel32.func('__stdcall', 'GetSystemPowerStatus', 'int', [koffi.out(koffi.pointer(POWER))])

const DwmGetWindowAttribute = dwmapi.func('__stdcall', 'DwmGetWindowAttribute', 'int32', ['intptr', 'uint32', 'void *', 'uint32'])

const SHAppBarMessage = shell32.func('__stdcall', 'SHAppBarMessage', 'intptr', ['uint32', koffi.inout(koffi.pointer(APPBARDATA))])
const SHQueryRecycleBin = shell32.func('__stdcall', 'SHQueryRecycleBinW', 'int32', ['str16', koffi.inout(koffi.pointer(RECYCLE))])
const SHEmptyRecycleBin = shell32.func('__stdcall', 'SHEmptyRecycleBinW', 'int32', ['intptr', 'str16', 'uint32'])
const SHCreateItemFromParsingName = shell32.func('__stdcall', 'SHCreateItemFromParsingName', 'int32', ['str16', 'intptr', 'void *', 'void *'])
const SHGetPropertyStoreForWindow = shell32.func('__stdcall', 'SHGetPropertyStoreForWindow', 'int32', ['intptr', 'void *', 'void *'])

const DeleteObject = gdi32.func('__stdcall', 'DeleteObject', 'int', ['intptr'])
const GetDIBits = gdi32.func('__stdcall', 'GetDIBits', 'int', ['intptr', 'intptr', 'uint32', 'uint32', 'void *', 'void *', 'uint32'])

const CoInitializeEx = ole32.func('__stdcall', 'CoInitializeEx', 'int32', ['intptr', 'uint32'])
const CoCreateInstance = ole32.func('__stdcall', 'CoCreateInstance', 'int32', ['void *', 'intptr', 'uint32', 'void *', 'void *'])
const CoTaskMemFree = ole32.func('__stdcall', 'CoTaskMemFree', 'void', ['intptr'])
const PropVariantClear = ole32.func('__stdcall', 'PropVariantClear', 'int32', ['void *'])

CoInitializeEx(0, 2)

// ---------------------------------------------------------------- COM

function guid(text: string): Buffer {
  const hex = text.replace(/-/g, '')
  const b = Buffer.from(hex, 'hex')
  b.subarray(0, 4).reverse()
  b.subarray(4, 6).reverse()
  b.subarray(6, 8).reverse()
  return b
}

function propertyKey(fmtid: string, pid: number): Buffer {
  const b = Buffer.alloc(20)
  guid(fmtid).copy(b)
  b.writeUInt32LE(pid, 16)
  return b
}

const P_VOID = koffi.proto('__stdcall', 'ComVoid', 'uint32', ['intptr'])
const P_1 = koffi.proto('__stdcall', 'Com1', 'int32', ['intptr', 'void *'])
const P_2 = koffi.proto('__stdcall', 'Com2', 'int32', ['intptr', 'void *', 'void *'])
const P_BIND = koffi.proto('__stdcall', 'ComBind', 'int32', ['intptr', 'intptr', 'void *', 'void *', 'void *'])
const P_NAME = koffi.proto('__stdcall', 'ComName', 'int32', ['intptr', 'uint32', 'void *'])
const P_NEXT = koffi.proto('__stdcall', 'ComNext', 'int32', ['intptr', 'uint32', 'void *', 'void *'])
const P_IMAGE = koffi.proto('__stdcall', 'ComImage', 'int32', ['intptr', SIZE, 'int32', 'void *'])
const P_ENDPOINT = koffi.proto('__stdcall', 'ComEndpoint', 'int32', ['intptr', 'int32', 'int32', 'void *'])
const P_ACTIVATE = koffi.proto('__stdcall', 'ComActivate', 'int32', ['intptr', 'void *', 'uint32', 'intptr', 'void *'])
const P_SETVOL = koffi.proto('__stdcall', 'ComSetVol', 'int32', ['intptr', 'float', 'intptr'])
const P_SETMUTE = koffi.proto('__stdcall', 'ComSetMute', 'int32', ['intptr', 'int32', 'intptr'])

function com(self: bigint, slot: number, proto: TypeObject, ...args: unknown[]): number {
  const vtable = BigInt(koffi.decode(self, 'intptr'))
  const fn = BigInt(koffi.decode(vtable + BigInt(slot * 8), 'intptr'))
  return koffi.call(fn, proto, self, ...args)
}
const release = (self: bigint): void => void com(self, 2, P_VOID)

const outPtr = (): Buffer => Buffer.alloc(8)
const readPtr = (b: Buffer): bigint => b.readBigInt64LE(0)

function takeString(b: Buffer): string {
  const p = readPtr(b)
  if (!p) return ''
  const s = koffi.decode.string16(p)
  CoTaskMemFree(p)
  return s
}

const IID_IShellItem2 = guid('7e9fb0d3-919f-4307-ab2e-9b1860310c93')
const IID_ImageFactory = guid('bcc18b79-ba16-442f-80c4-8a59c30c463b')
const IID_EnumShellItems = guid('70629033-e363-4a28-a567-0db78006e6d7')
const IID_PropertyStore = guid('886d8eeb-8cf2-4446-8d02-cdba1dbdcf99')
const BHID_EnumItems = guid('94f60519-2850-4924-aa5a-d15e84868039')
const PKEY_AppId = propertyKey('9f4c2855-9f79-4b39-a8d0-e1d42de1d5f3', 5)
const PKEY_LinkTarget = propertyKey('b9b4b3fc-2b51-4a42-b5d8-324146afcf25', 2)
const PKEY_FileDescription = propertyKey('0cef7d53-fa64-11d1-a203-0000f81fedee', 3)

function shellItem(path: string, iid: Buffer): bigint | null {
  const out = outPtr()
  return SHCreateItemFromParsingName(path, 0, iid, out) === 0 ? readPtr(out) : null
}

function itemString(item: bigint, key: Buffer): string {
  const out = outPtr()
  return com(item, 17, P_2, key, out) === 0 ? takeString(out) : ''
}

export interface ShellApp {
  aumid: string
  name: string
  exe: string
}

/** Wszystko, co widać w menu Start, razem z aplikacjami ze Sklepu. */
export function listInstalledApps(): ShellApp[] {
  const folder = shellItem('shell:AppsFolder', IID_IShellItem2)
  if (!folder) return []
  const out = outPtr()
  const apps: ShellApp[] = []
  if (com(folder, 3, P_BIND, 0, BHID_EnumItems, IID_EnumShellItems, out) === 0) {
    const en = readPtr(out)
    const itemOut = outPtr()
    while (com(en, 3, P_NEXT, 1, itemOut, null) === 0) {
      // IEnumShellItems zwraca IShellItem; GetString wymaga IShellItem2
      const base = readPtr(itemOut)
      const q = outPtr()
      if (com(base, 0, P_2, IID_IShellItem2, q) === 0) {
        const item = readPtr(q)
        const nameOut = outPtr()
        const name = com(item, 5, P_NAME, 0, nameOut) === 0 ? takeString(nameOut) : ''
        const aumid = itemString(item, PKEY_AppId)
        if (name && aumid) apps.push({ aumid, name, exe: itemString(item, PKEY_LinkTarget) })
        release(item)
      }
      release(base)
    }
    release(en)
  }
  release(folder)
  return apps
}

export function fileDescription(path: string): string {
  const item = shellItem(path, IID_IShellItem2)
  if (!item) return ''
  const s = itemString(item, PKEY_FileDescription)
  release(item)
  return s
}

/** Ikona jako premultiplied BGRA, od góry do dołu. */
export function shellIcon(parsingName: string, size: number): Buffer | null {
  const factory = shellItem(parsingName, IID_ImageFactory)
  if (!factory) return null
  const out = outPtr()
  const SIIGBF_ICONONLY = 0x4
  const hr = com(factory, 3, P_IMAGE, { cx: size, cy: size }, SIIGBF_ICONONLY, out)
  release(factory)
  if (hr !== 0) return null
  const bitmap = readPtr(out)
  const header = Buffer.alloc(64)
  header.writeUInt32LE(40, 0)
  header.writeInt32LE(size, 4)
  header.writeInt32LE(-size, 8)
  header.writeUInt16LE(1, 12)
  header.writeUInt16LE(32, 14)
  const pixels = Buffer.alloc(size * size * 4)
  const dc = GetDC(0)
  const lines = GetDIBits(dc, bitmap, 0, size, pixels, header, 0)
  ReleaseDC(0, dc)
  DeleteObject(bitmap)
  return lines === size ? pixels : null
}

// ---------------------------------------------------------------- okna

/** Nakładki samego Windows: menu Start, powiadomienia, wyszukiwarka. Dla użytkownika to nie są aplikacje. */
const SHELL_HOSTS = /\\(ShellExperienceHost|StartMenuExperienceHost|SearchHost|SearchApp|TextInputHost|LockApp|ShellHost|ScreenClippingHost)\.exe$/i

export interface NativeWindow {
  hwnd: number
  title: string
  exe: string
  aumid: string
  minimized: boolean
  rect: PhysicalRect
}

interface Identity {
  pid: number
  exe: string
  aumid: string
}

const identities = new Map<number, Identity>()
const text = Buffer.alloc(1024)
const dword = Buffer.alloc(4)

function readText(length: number): string {
  return text.toString('utf16le', 0, length * 2)
}

function windowAumid(hwnd: number): string {
  const out = outPtr()
  if (SHGetPropertyStoreForWindow(hwnd, IID_PropertyStore, out) !== 0) return ''
  const store = readPtr(out)
  const variant = Buffer.alloc(24)
  let id = ''
  if (com(store, 5, P_2, PKEY_AppId, variant) === 0 && variant.readUInt16LE(0) === 31) {
    id = koffi.decode.string16(variant.readBigInt64LE(8))
  }
  PropVariantClear(variant)
  release(store)
  return id
}

function identify(hwnd: number, pid: number): Identity {
  const known = identities.get(hwnd)
  if (known && known.pid === pid) return known
  let exe = ''
  let aumid = windowAumid(hwnd)
  const process = OpenProcess(0x1000, 0, pid)
  if (process) {
    const len = Buffer.alloc(4)
    len.writeUInt32LE(512)
    if (QueryFullProcessImageName(process, 0, text, len)) exe = readText(len.readUInt32LE(0))
    if (!aumid) {
      len.writeUInt32LE(512)
      if (GetApplicationUserModelId(process, len, text) === 0) aumid = readText(len.readUInt32LE(0) - 1)
    }
    CloseHandle(process)
  }
  const identity = { pid, exe, aumid }
  identities.set(hwnd, identity)
  return identity
}

function pidOf(hwnd: number): number {
  dword.writeUInt32LE(0)
  GetWindowThreadProcessId(hwnd, dword)
  return dword.readUInt32LE(0)
}

function className(hwnd: number): string {
  return readText(GetClassName(hwnd, text, 256))
}

function isAppWindow(hwnd: number): boolean {
  if (!IsWindowVisible(hwnd)) return false
  const style = GetWindowLong(hwnd, -20)
  const toolWindow = (style & 0x80) !== 0
  const appWindow = (style & 0x40000) !== 0
  if (toolWindow) return false
  if (!appWindow && GetWindow(hwnd, 4)) return false
  dword.writeUInt32LE(0)
  DwmGetWindowAttribute(hwnd, 14, dword, 4)
  return dword.readUInt32LE(0) === 0
}

export function listWindows(): NativeWindow[] {
  const handles: number[] = []
  EnumWindows((hwnd: Ptr) => {
    handles.push(Number(hwnd))
    return 1
  }, 0)
  const alive = new Set(handles)
  for (const h of identities.keys()) if (!alive.has(h)) identities.delete(h)

  const windows: NativeWindow[] = []
  for (const hwnd of handles) {
    if (!isAppWindow(hwnd)) continue
    const title = readText(GetWindowText(hwnd, text, 500))
    if (!title) continue
    const pid = pidOf(hwnd)
    if (pid === process.pid) continue
    const cls = className(hwnd)
    if (cls === 'Progman' || cls === 'WorkerW') continue
    const { exe, aumid } = identify(hwnd, pid)
    if (SHELL_HOSTS.test(exe)) continue
    const r = { left: 0, top: 0, right: 0, bottom: 0 }
    GetWindowRect(hwnd, r)
    const rect = { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }
    windows.push({ hwnd, title, exe, aumid, minimized: !!IsIconic(hwnd), rect })
  }
  return windows
}

export interface ForegroundInfo {
  hwnd: number
  /** Nasze okno albo nakładka Windows: nie zmienia aktywnej aplikacji. */
  own: boolean
  desktop: boolean
  /** Ma pasek tytułu, więc jest co najwyżej zmaksymalizowane, a nie pełnoekranowe. */
  captioned: boolean
  rect: { x: number; y: number; width: number; height: number }
}

export function foreground(): ForegroundInfo {
  const hwnd = Number(GetForegroundWindow())
  const rect = { left: 0, top: 0, right: 0, bottom: 0 }
  if (!hwnd) return { hwnd, own: false, desktop: true, captioned: false, rect: { x: 0, y: 0, width: 0, height: 0 } }
  GetWindowRect(hwnd, rect)
  const cls = className(hwnd)
  return {
    hwnd,
    own: pidOf(hwnd) === process.pid || SHELL_HOSTS.test(identify(hwnd, pidOf(hwnd)).exe),
    desktop: cls === 'Progman' || cls === 'WorkerW' || cls === 'Shell_TrayWnd' || cls === 'Shell_SecondaryTrayWnd',
    captioned: (GetWindowLong(hwnd, -16) & 0xc00000) === 0xc00000,
    rect: { x: rect.left, y: rect.top, width: rect.right - rect.left, height: rect.bottom - rect.top }
  }
}

export function activateWindow(hwnd: number): void {
  if (IsIconic(hwnd)) ShowWindow(hwnd, 9)
  if (!SetForegroundWindow(hwnd)) {
    // Windows blokuje przejęcie fokusu bez świeżego zdarzenia wejścia: puste naciśnięcie je dostarcza.
    keybdEvent(0xe8, 0, 0, 0)
    keybdEvent(0xe8, 0, 2, 0)
    SetForegroundWindow(hwnd)
  }
}

export const minimizeWindow = (hwnd: number): void => void ShowWindow(hwnd, 6)
export const toggleMaximize = (hwnd: number): void => void ShowWindow(hwnd, IsZoomed(hwnd) ? 9 : 3)
export const closeWindow = (hwnd: number): void => void PostMessage(hwnd, 0x10, 0, 0)

export function sendKeys(...codes: number[]): void {
  for (const c of codes) keybdEvent(c, 0, 0, 0)
  for (const c of [...codes].reverse()) keybdEvent(c, 0, 2, 0)
}

/**
 * Kliknięcia przyjmuje wewnętrzne okno Chromium, a samo okno bez fokusu je odrzuca. Przy wyłączonym usypianiu w tle
 * Chromium chowa to wnętrze razem z oknem, ale już go nie pokazuje: ikony reagują na kursor, a kliknięcia przepadają.
 */
export function keepClickable(hwnd: number): void {
  const content = Number(FindWindowEx(hwnd, 0, 'Chrome_RenderWidgetHostHWND', null))
  if (content && !IsWindowVisible(content)) ShowWindow(content, 8)
}

/** Czy okno przepuszcza mysz do tego, co jest pod nim. */
export const clickThrough = (hwnd: number): boolean => (GetWindowLong(hwnd, -20) & 0x20) !== 0

/** Czy lewy lub prawy przycisk albo Escape są teraz wciśnięte. */
export function pressed(): { mouse: boolean; escape: boolean } {
  return {
    mouse: (GetAsyncKeyState(1) & 0x8000) !== 0 || (GetAsyncKeyState(2) & 0x8000) !== 0,
    escape: (GetAsyncKeyState(0x1b) & 0x8000) !== 0
  }
}

// ---------------------------------------------------------------- AppBar i pasek zadań

export interface PhysicalRect {
  x: number
  y: number
  width: number
  height: number
}

const registered = new Set<number>()

const appBar = (hWnd: number, edge = 0, rc = { left: 0, top: 0, right: 0, bottom: 0 }, lParam = 0) => ({
  cbSize: koffi.sizeof(APPBARDATA),
  hWnd,
  uCallbackMessage: 0x8000 + 77,
  uEdge: edge,
  rc,
  lParam
})

/** Rezerwuje pas ekranu, żeby zmaksymalizowane okna nie wchodziły pod pasek ani Dock. */
export function reserveEdge(hwnd: number, edge: 'top' | 'bottom', r: PhysicalRect): void {
  if (!registered.has(hwnd)) {
    SHAppBarMessage(0, appBar(hwnd))
    registered.add(hwnd)
  }
  const rc = { left: r.x, top: r.y, right: r.x + r.width, bottom: r.y + r.height }
  SHAppBarMessage(3, appBar(hwnd, edge === 'top' ? 1 : 3, rc))
}

export function releaseEdge(hwnd: number): void {
  if (!registered.delete(hwnd)) return
  SHAppBarMessage(1, appBar(hwnd))
}

function taskbars(): number[] {
  const found: number[] = []
  for (const cls of ['Shell_TrayWnd', 'Shell_SecondaryTrayWnd']) {
    let h = 0
    while ((h = Number(FindWindowEx(0, h, cls, null)))) found.push(h)
  }
  return found
}

export const taskbarAutoHide = (): boolean => (Number(SHAppBarMessage(4, appBar(0))) & 1) !== 0

export function setTaskbarAutoHide(on: boolean): void {
  SHAppBarMessage(10, appBar(taskbars()[0] ?? 0, 0, undefined, on ? 1 : 0))
}

export function showTaskbars(visible: boolean): void {
  for (const h of taskbars()) if (!!IsWindowVisible(h) !== visible) ShowWindow(h, visible ? 5 : 0)
}

/** Prostokąty widocznych pasków zadań w pikselach fizycznych. */
export function taskbarRects(): PhysicalRect[] {
  if (taskbarAutoHide()) return []
  return taskbars()
    .filter((h) => IsWindowVisible(h))
    .map((h) => {
      const r = { left: 0, top: 0, right: 0, bottom: 0 }
      GetWindowRect(h, r)
      return { x: r.left, y: r.top, width: r.right - r.left, height: r.bottom - r.top }
    })
}

// ---------------------------------------------------------------- paski tytułu

export interface TitleBar {
  rect: PhysicalRect
  title: string
  active: boolean
  maximized: boolean
  canMinimize: boolean
  canMaximize: boolean
  canClose: boolean
}

/** Opisuje pasek tytułu narysowany przez Windows. Null, gdy aplikacja rysuje pasek sama albo go nie ma. */
export function titleBar(hwnd: number): TitleBar | null {
  if (!isAppWindow(hwnd) || IsIconic(hwnd)) return null
  if ((GetWindowLong(hwnd, -16) & 0xc00000) !== 0xc00000) return null
  const info = Buffer.alloc(44)
  info.writeUInt32LE(44)
  if (!GetTitleBarInfo(hwnd, info)) return null
  const bottom = info.readInt32LE(16)
  const height = bottom - info.readInt32LE(8)
  const client = { x: 0, y: 0 }
  ClientToScreen(hwnd, client)
  // Własne paski zaczynają obszar klienta przy samej górze okna, zwykłe dopiero pod paskiem.
  if (height < 16 || client.y < bottom - 2) return null
  const frame = Buffer.alloc(16)
  if (DwmGetWindowAttribute(hwnd, 9, frame, 16) !== 0) return null
  const left = frame.readInt32LE(0)
  const maximized = !!IsZoomed(hwnd)
  const top = maximized ? info.readInt32LE(8) : frame.readInt32LE(4)
  const usable = (index: number): boolean => (info.readUInt32LE(20 + index * 4) & 0x8001) === 0
  return {
    rect: { x: left, y: top, width: frame.readInt32LE(8) - left, height: bottom - top },
    title: readText(GetWindowText(hwnd, text, 500)),
    active: Number(GetForegroundWindow()) === hwnd,
    maximized,
    canMinimize: usable(2),
    canMaximize: usable(3),
    canClose: usable(5)
  }
}

/** Ustawia okno dokładnie nad wskazanym, ale pod wszystkim, co je zasłania. */
export function placeAbove(hwnd: number, target: number): void {
  const above = Number(GetWindow(target, 3))
  if (above === hwnd) return
  const topmost = (h: number): boolean => (GetWindowLong(h, -20) & 8) !== 0
  // Wstawienie za oknem „zawsze na wierzchu" przeniosłoby tam i nasze, więc wtedy bierzemy szczyt zwykłych okien.
  const after = topmost(target) ? -1 : !above || topmost(above) ? 0 : above
  SetWindowPos(hwnd, after, 0, 0, 0, 0, 0x13)
}

/** Ustawia widoczny lewy górny róg okna w podanym punkcie. */
export function moveWindow(hwnd: number, x: number, y: number): void {
  const frame = Buffer.alloc(16)
  const r = { left: 0, top: 0, right: 0, bottom: 0 }
  if (IsZoomed(hwnd) || DwmGetWindowAttribute(hwnd, 9, frame, 16) !== 0) return
  GetWindowRect(hwnd, r)
  SetWindowPos(hwnd, 0, x - frame.readInt32LE(0) + r.left, y - frame.readInt32LE(4) + r.top, 0, 0, 0x4015)
}

/** Systemowe menu okna w podanym punkcie (piksele fizyczne). */
export function systemMenu(hwnd: number, x: number, y: number): void {
  activateWindow(hwnd)
  PostMessage(hwnd, 0x313, 0, ((y & 0xffff) << 16) | (x & 0xffff))
}

// ---------------------------------------------------------------- zdjęcia okien

export interface WindowShot {
  width: number
  height: number
  pixels: Uint8Array
  crop: [number, number, number, number]
  rounded: boolean
  rect: PhysicalRect
}

/** Zdjęcie okna. Rysuje je sama aplikacja, więc inne okna go nie zasłaniają. */
export async function captureWindow(hwnd: number): Promise<WindowShot | null> {
  if (IsIconic(hwnd)) return null
  const r = { left: 0, top: 0, right: 0, bottom: 0 }
  GetWindowRect(hwnd, r)
  const width = r.right - r.left
  const height = r.bottom - r.top
  const frame = Buffer.alloc(16)
  if (width < 40 || height < 40 || width * height > 4e7 || DwmGetWindowAttribute(hwnd, 9, frame, 16) !== 0) return null
  const [left, top, right, bottom] = [0, 4, 8, 12].map((o) => frame.readInt32LE(o))
  const bar = titleBar(hwnd)
  const rounded = !IsZoomed(hwnd)

  const screenDc = GetDC(0)
  const dc = CreateCompatibleDC(screenDc)
  const bitmap = CreateCompatibleBitmap(screenDc, width, height)
  const previous = SelectObject(dc, bitmap)
  try {
    // W osobnym wątku, bo aplikacja może odpowiedzieć z opóźnieniem.
    const ok = await new Promise<number>((resolve) => PrintWindow.async(hwnd, dc, 2, (_e: unknown, result: number) => resolve(result)))
    if (!ok) return null
    // Nasz pasek tytułu jest osobnym oknem, więc doklejamy go z ekranu.
    if (bar) BitBlt(dc, bar.rect.x - r.left, bar.rect.y - r.top, bar.rect.width, bar.rect.height, screenDc, bar.rect.x, bar.rect.y, 0xcc0020)
    SelectObject(dc, previous)
    const header = Buffer.alloc(64)
    header.writeUInt32LE(40, 0)
    header.writeInt32LE(width, 4)
    header.writeInt32LE(-height, 8)
    header.writeUInt16LE(1, 12)
    header.writeUInt16LE(32, 14)
    const pixels = Buffer.alloc(width * height * 4)
    if (GetDIBits(dc, bitmap, 0, height, pixels, header, 0) !== height) return null
    return {
      width, height, pixels, rounded,
      crop: [(left - r.left) / width, (top - r.top) / height, (right - r.left) / width, (bottom - r.top) / height],
      rect: { x: left, y: top, width: right - left, height: bottom - top }
    }
  } finally {
    SelectObject(dc, previous)
    DeleteObject(bitmap)
    DeleteDC(dc)
    ReleaseDC(0, screenDc)
  }
}

export const isShown = (hwnd: number): boolean => !!IsWindowVisible(hwnd)
export const foregroundHandle = (): number => Number(GetForegroundWindow())

/** Czy w tym punkcie jest przycisk minimalizacji. Aplikacje z własnym paskiem nie zawsze to mówią, wtedy zgadujemy. */
export function onMinimizeButton(hwnd: number, x: number, y: number): boolean {
  const result = outPtr()
  if (!HitTest(hwnd, 0x84, 0, ((y & 0xffff) << 16) | (x & 0xffff), 2, 30, result)) return false
  const hit = result.readInt32LE(0)
  if (hit !== 1) return hit === 8
  const r = { left: 0, top: 0, right: 0, bottom: 0 }
  GetWindowRect(hwnd, r)
  const scale = (GetDpiForWindow(hwnd) || 96) / 96
  const fromRight = (r.right - x) / scale
  return fromRight > 88 && fromRight < 156 && (y - r.top) / scale < 44
}

export const isMinimized = (hwnd: number): boolean => !!IsIconic(hwnd)

function minimizeAnimation(): boolean {
  const info = Buffer.alloc(8)
  info.writeUInt32LE(8)
  SystemParametersInfo(0x48, 8, info, 0)
  return info.readInt32LE(4) !== 0
}

const animatedByUser = minimizeAnimation()
let animated = animatedByUser

/** Wyłącza na chwilę animację Windows, żeby nie nakładała się na naszą. Nic nie zapisuje w ustawieniach. */
export function setMinimizeAnimation(on: boolean): void {
  if (!animatedByUser || animated === on) return
  animated = on
  const info = Buffer.alloc(8)
  info.writeUInt32LE(8)
  info.writeInt32LE(on ? 1 : 0, 4)
  SystemParametersInfo(0x49, 8, info, 0)
}

// ---------------------------------------------------------------- dymki powiadomień

/** Okno, w którym Windows pokazuje dymki. W spoczynku ma zerową wysokość i stoi przy prawej krawędzi. */
function toastWindow(): number {
  let h = 0
  while ((h = Number(FindWindowEx(0, h, 'Windows.UI.Core.CoreWindow', null)))) {
    if (!/\\ShellExperienceHost\.exe$/i.test(identify(h, pidOf(h)).exe)) continue
    const r = { left: 0, top: 0, right: 0, bottom: 0 }
    GetWindowRect(h, r)
    const width = r.right - r.left
    if (width > 250 && width < 900 && r.top > 0 && r.bottom - r.top < width) return h
  }
  return 0
}

/** Robi systemowy dymek przezroczystym i nieklikalnym albo przywraca mu zwykły wygląd. */
export function muteToasts(on: boolean): void {
  const h = toastWindow()
  if (!h) return
  const style = GetWindowLong(h, -20)
  const muted = (style & 0x80020) === 0x80020
  if (on === muted) return
  if (on) {
    SetWindowLongPtr(h, -20, style | 0x80020)
    SetLayeredWindowAttributes(h, 0, 0, 2)
  } else {
    SetLayeredWindowAttributes(h, 0, 255, 2)
    SetWindowLongPtr(h, -20, style & ~0x80020)
  }
}

// ---------------------------------------------------------------- biurko

/** Przypina okno do biurka: zawsze pod aplikacjami, ale widoczne także po Win+D. */
export function pinToDesktop(hwnd: number): void {
  const desktop = Number(FindWindowEx(0, 0, 'Progman', null))
  if (desktop) SetWindowLongPtr(hwnd, -8, desktop)
  SetWindowPos(hwnd, 1, 0, 0, 0, 0, 0x13)
}

/** Chowa lub pokazuje systemową listę ikon. Nie zmienia ustawień Windows ani położenia ikon. */
export function showNativeDesktopIcons(visible: boolean): void {
  let view = 0
  for (const cls of ['Progman', 'WorkerW']) {
    let h = 0
    while (!view && (h = Number(FindWindowEx(0, h, cls, null)))) view = Number(FindWindowEx(h, 0, 'SHELLDLL_DefView', null))
  }
  const list = view && Number(FindWindowEx(view, 0, 'SysListView32', null))
  if (list && !!IsWindowVisible(list) !== visible) ShowWindow(list, visible ? 5 : 0)
}

export const isHiddenFile = (path: string): boolean => (GetFileAttributes(path) & 0x6) !== 0

// ---------------------------------------------------------------- system

function withEndpoint<T>(fallback: T, use: (volume: bigint) => T): T {
  const out = outPtr()
  const clsid = guid('bcde0395-e52f-467c-8e3d-c4579291692e')
  const iid = guid('a95664d2-9614-4f35-a746-de8db63617e6')
  if (CoCreateInstance(clsid, 0, 1, iid, out) !== 0) return fallback
  const enumerator = readPtr(out)
  try {
    if (com(enumerator, 4, P_ENDPOINT, 0, 1, out) !== 0) return fallback
    const device = readPtr(out)
    const hr = com(device, 3, P_ACTIVATE, guid('5cdf2c82-841e-4546-9722-0cf74078229a'), 1, 0, out)
    release(device)
    if (hr !== 0) return fallback
    const volume = readPtr(out)
    try {
      return use(volume)
    } finally {
      release(volume)
    }
  } finally {
    release(enumerator)
  }
}

export interface Volume {
  level: number
  muted: boolean
}

export function getVolume(): Volume | null {
  return withEndpoint<Volume | null>(null, (v) => {
    const level = Buffer.alloc(4)
    const mute = Buffer.alloc(4)
    com(v, 9, P_1, level)
    com(v, 15, P_1, mute)
    return { level: level.readFloatLE(0), muted: mute.readInt32LE(0) !== 0 }
  })
}

export function setMuted(muted: boolean): void {
  withEndpoint(undefined, (v) => void com(v, 14, P_SETMUTE, muted ? 1 : 0, 0))
}

export function setVolume(level: number): void {
  withEndpoint(undefined, (v) => {
    com(v, 7, P_SETVOL, Math.min(1, Math.max(0, level)), 0)
    com(v, 14, P_SETMUTE, level <= 0 ? 1 : 0, 0)
  })
}

export function battery(): { percent: number; charging: boolean } | null {
  const s = { ACLineStatus: 0, BatteryFlag: 128, BatteryLifePercent: 255 }
  if (!GetSystemPowerStatus(s) || s.BatteryFlag & 128 || s.BatteryLifePercent > 100) return null
  return { percent: s.BatteryLifePercent, charging: s.ACLineStatus === 1 }
}

/** Przy pełnym Koszu zapytanie trwa nawet pół sekundy, dlatego idzie w osobnym wątku. */
export function countRecycleBin(done: (count: number) => void): void {
  const info = { cbSize: koffi.sizeof(RECYCLE), i64Size: 0, i64NumItems: 0 }
  SHQueryRecycleBin.async(null, info, (_e: unknown, hr: number) => done(hr === 0 ? Number(info.i64NumItems) : 0))
}

export function emptyRecycleBin(done: () => void): void {
  SHEmptyRecycleBin.async(0, null, 0x1 | 0x2 | 0x4, () => done())
}
export const lockScreen = (): void => void LockWorkStation()

const P_AT = koffi.proto('__stdcall', 'ComAt', 'int32', ['intptr', 'uint32', 'void *'])
const P_STR_OUT = koffi.proto('__stdcall', 'ComStrOut', 'int32', ['intptr', 'str16', 'void *'])

/** Tapeta monitora, do którego należy punkt (piksele fizyczne). Każdy monitor może mieć inną. */
export function wallpaperAt(x: number, y: number): string {
  const out = outPtr()
  const clsid = guid('c2cf3110-460e-4fc1-b9d0-8a1c0c9cc4bd')
  if (CoCreateInstance(clsid, 0, 4, guid('b92b56a9-8b55-4e14-9a89-0199bbb6f93b'), out) !== 0) return wallpaperPath()
  const desktop = readPtr(out)
  try {
    const count = Buffer.alloc(4)
    com(desktop, 6, P_1, count)
    for (let i = 0; i < count.readUInt32LE(0); i++) {
      if (com(desktop, 5, P_AT, i, out) !== 0) continue
      const monitor = takeString(out)
      const r = Buffer.alloc(16)
      if (com(desktop, 7, P_STR_OUT, monitor, r) !== 0) continue
      const inside = x >= r.readInt32LE(0) && y >= r.readInt32LE(4) && x < r.readInt32LE(8) && y < r.readInt32LE(12)
      if (inside && com(desktop, 4, P_STR_OUT, monitor, out) === 0) return takeString(out) || wallpaperPath()
    }
  } finally {
    release(desktop)
  }
  return wallpaperPath()
}

export function wallpaperPath(): string {
  const b = Buffer.alloc(1040)
  if (!SystemParametersInfo(0x73, 520, b, 0)) return ''
  return b.toString('utf16le').split('\0')[0]
}

export function broadcastThemeChange(): void {
  SendMessageTimeout(0xffff, 0x1a, 0, 'ImmersiveColorSet', 2, 200, Buffer.alloc(8))
}
