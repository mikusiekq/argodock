/// <reference types="electron-vite/node" />
/** Klawisz Windows otwiera panel aplikacji zamiast menu Start. Skróty takie jak Win+E działają bez zmian. Ten sam wątek pilnuje klawiszy głośności. */
import createWorker from './winkeyWorker?nodeWorker'

const flags = new Int32Array(new SharedArrayBuffer(12))
let started = false

export interface VolumeKey {
  volume: 'mute' | 'down' | 'up'
  /** Z Shift i Alt krok jest cztery razy mniejszy, jak w macOS. */
  fine: boolean
}

export function startWinKey(pressed: () => void, volume: (key: VolumeKey) => void): void {
  if (started) return
  started = true
  const worker = createWorker({ workerData: flags.buffer })
  worker.on('message', (message: 'win' | VolumeKey) => (message === 'win' ? pressed() : volume(message)))
  worker.on('error', (error) => console.warn('Klawisz Windows:', error))
  worker.unref()
}

/** Wyłączone przejmowanie oddaje klawisz systemowi, na przykład w grze na pełnym ekranie. */
export const captureWinKey = (on: boolean): void => void Atomics.store(flags, 0, on ? 1 : 0)
export const captureVolumeKeys = (on: boolean): void => void Atomics.store(flags, 2, on ? 1 : 0)
export const stopWinKey = (): void => void Atomics.store(flags, 1, 1)
