import { app } from 'electron'
import { setLanguage } from '../shared/i18n'
import type { Settings } from '../shared/types'

/** Bez własnego wyboru: polski na polskim Windowsie, a na każdym innym angielski. */
export function applyLanguage(choice: Settings['language'] = 'system'): void {
  const system = app.getPreferredSystemLanguages()[0] ?? app.getLocale()
  setLanguage(choice !== 'system' ? choice : /^pl\b/i.test(system) ? 'pl' : 'en')
}
