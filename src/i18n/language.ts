// The languages of the app. The text of the interface changes; the data of the user does not.
export type Language = 'en' | 'pt-BR';

export const LANGUAGES: { id: Language; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'pt-BR', label: 'Português' },
];

export const DEFAULT_LANGUAGE: Language = 'pt-BR';

export function isLanguage(value: unknown): value is Language {
  return value === 'pt-BR' || value === 'en';
}

// The language of the interface: the one the user chose in the switch and saved in this browser, else Portuguese. The
// language of the browser is not read on purpose: the app is for Brazilian teams and opens in Portuguese for everyone.
export function detectLanguage(saved: string | null): Language {
  return isLanguage(saved) ? saved : DEFAULT_LANGUAGE;
}
