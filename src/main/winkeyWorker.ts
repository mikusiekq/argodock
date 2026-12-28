/**
 * Nasłuch klawisza Windows. Działa w osobnym wątku, bo system czeka na odpowiedź przy każdym naciśnięciu klawisza,
 * więc praca głównego procesu nie może opóźniać pisania.
 */
import { parentPort, workerData } from 'node:worker_threads'
import koffi from 'koffi'

/** [0] czy przejmować klawisz, [1] czy zakończyć wątek */
const flags = new Int32Array(workerData as SharedArrayBuffer)

const user32 = koffi.load('user32.dll')
const kernel32 = koffi.load('kernel32.dll')
const KEY = koffi.struct('KBDLLHOOKSTRUCT', { vkCode: 'uint32', scanCode: 'uint32', flags: 'uint32', time: 'uint32', extra: 'uintptr' })
const HookProc = koffi.proto('intptr __stdcall HookProc(int code, uintptr message, void *data)')
const SetWindowsHookEx = user32.func('__stdcall', 'SetWindowsHookExW', 'intptr', ['int', koffi.pointer(HookProc), 'intptr', 'uint32'])
const UnhookWindowsHookEx = user32.func('__stdcall', 'UnhookWindowsHookEx', 'int', ['intptr'])
const CallNextHookEx = user32.func('__stdcall', 'CallNextHookEx', 'intptr', ['intptr', 'int', 'uintptr', 'void *'])
const MsgWait = user32.func('__stdcall', 'MsgWaitForMultipleObjects', 'uint32', ['uint32', 'void *', 'int', 'uint32', 'uint32'])
const PeekMessage = user32.func('__stdcall', 'PeekMessageW', 'int', ['void *', 'intptr', 'uint32', 'uint32', 'uint32'])
const keybdEvent = user32.func('__stdcall', 'keybd_event', 'void', ['uint8', 'uint8', 'uint32', 'uintptr'])
const GetModuleHandle = kernel32.func('__stdcall', 'GetModuleHandleW', 'intptr', ['str16'])

const MASK = 0xe8
let held = false
let alone = false
let last = 0

function key(vk: number, down: boolean, time: number): void {
  if (vk === MASK) return
  if (vk !== 0x5b && vk !== 0x5c) {
    alone = false
    return
  }
  if (down) {
    // Po Win+L puszczenie klawisza trafia do ekranu blokady. Długa cisza znaczy więc nowe naciśnięcie, a nie powtórzenie.
    if (!held || time - last > 1500) alone = true
    held = true
    last = time
    return
  }
  if (held && alone && Atomics.load(flags, 0)) {
    // Windows otwiera menu Start tylko po samotnym naciśnięciu. Pusty klawisz sprawia, że widzi skrót, który nic nie robi.
    keybdEvent(MASK, 0, 0, 0)
    keybdEvent(MASK, 0, 2, 0)
    parentPort!.postMessage('win')
  }
  held = false
  alone = false
}

const callback = koffi.register((code: number, message: number | bigint, data: unknown): number | bigint => {
  if (code === 0) {
    const { vkCode, time } = koffi.decode(data, KEY) as { vkCode: number; time: number }
    const type = Number(message)
    key(vkCode, type === 0x100 || type === 0x104, time)
  }
  return CallNextHookEx(0, code, message, data) as number | bigint
}, koffi.pointer(HookProc))

const hook = SetWindowsHookEx(13, callback, GetModuleHandle(null), 0)
if (Number(hook)) {
  const message = Buffer.alloc(48)
  // Limit czasu, żeby wątek dał się zatrzymać przy zamykaniu programu.
  while (!Atomics.load(flags, 1)) {
    MsgWait(0, null, 0, 250, 0x4ff)
    while (PeekMessage(message, 0, 0, 0, 1));
  }
  UnhookWindowsHookEx(hook)
} else console.warn('Nie udało się przejąć klawisza Windows.')
koffi.unregister(callback)
