/** Teksty po polsku i angielsku stoją obok siebie w kodzie: t('Zamknij', 'Close'). */
export type Language = 'pl' | 'en'

let current: Language = 'en'

export const language = (): Language => current
export function setLanguage(next: Language): void {
  current = next
}

export const t = (pl: string, en: string): string => (current === 'pl' ? pl : en)

/** Zapis dat i godzin. Angielski ma kilka odmian, więc bierzemy tę z systemu, jeśli jest angielski. */
export function locale(): string {
  if (current === 'pl') return 'pl'
  return navigator.language.startsWith('en') ? navigator.language : 'en-GB'
}
