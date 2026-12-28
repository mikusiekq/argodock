/// <reference types="electron-vite/node" />
/** Klawisz Windows otwiera panel aplikacji zamiast menu Start. Skróty takie jak Win+E działają bez zmian. */
import createWorker from './winkeyWorker?nodeWorker'

const flags = new Int32Array(new SharedArrayBuffer(8))
let started = false

export function startWinKey(pressed: () => void): void {
  if (started) return
  started = true
  const worker = createWorker({ workerData: flags.buffer })
  worker.on('message', pressed)
  worker.on('error', (error) => console.warn('Klawisz Windows:', error))
  worker.unref()
}

/** Wyłączone przejmowanie oddaje klawisz systemowi, na przykład w grze na pełnym ekranie. */
export const captureWinKey = (on: boolean): void => void Atomics.store(flags, 0, on ? 1 : 0)
export const stopWinKey = (): void => void Atomics.store(flags, 1, 1)
