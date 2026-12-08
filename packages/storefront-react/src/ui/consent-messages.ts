/**
 * Texts of `ConsentCheckbox`. Only the generic ones: the wording of the consent itself (what the buyer accepts) and of
 * the privacy notice is the store's (it carries a legal version), so it is never written here. Spanish (es-MX) by
 * default, English with `en*`; every text can be overridden with `messages` (a partial map).
 */
const ES = {
  'consent.noticeLink': 'Aviso de privacidad',
  'consent.newTab': '(se abre en otra pestaña)',
  'consent.required': 'Este campo es obligatorio.',
} as const

export type ConsentMessageKey = keyof typeof ES
export type ConsentMessages = Record<ConsentMessageKey, string>

const EN: ConsentMessages = {
  'consent.noticeLink': 'Privacy notice',
  'consent.newTab': '(opens in a new tab)',
  'consent.required': 'This field is required.',
}

export function consentMessages(locale?: string | null, overrides?: Partial<ConsentMessages> | null): ConsentMessages {
  const base: ConsentMessages = (locale ?? 'es').toLowerCase().startsWith('en') ? EN : { ...ES }
  return overrides ? { ...base, ...overrides } : base
}
