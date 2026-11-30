/**
 * Texts of `<VariantSelectorUI>`. Spanish (es-MX) by default, English with `en*`; every text can be overridden with
 * `messages` (a partial map). The sold-out / backorder / preorder words are NOT here: they come from the availability
 * catalog (`option.sold_out`, `option.backorder`, `option.preorder`), so a store overrides them once for the whole SDK.
 */
const ES = {
  /** Announced (screen reader only) on a value that no variant offers. */
  'variants.unavailable': 'no disponible',
} as const

export type VariantSelectorMessageKey = keyof typeof ES
export type VariantSelectorMessages = Record<VariantSelectorMessageKey, string>

const EN: VariantSelectorMessages = {
  'variants.unavailable': 'unavailable',
}

export function variantSelectorMessages(locale?: string | null, overrides?: Partial<VariantSelectorMessages> | null): VariantSelectorMessages {
  const base: VariantSelectorMessages = (locale ?? 'es').toLowerCase().startsWith('en') ? EN : { ...ES }
  return overrides ? { ...base, ...overrides } : base
}
