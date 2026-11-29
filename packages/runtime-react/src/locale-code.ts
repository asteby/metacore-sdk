import { baseLanguage } from './bundled-translation'

/**
 * Locales for per-field translations, read only from the modal metadata and
 * reduced to bare language codes (`es-MX` -> `es`), which is how translation
 * patches are keyed. Both the primary and the list must come from the modal:
 * when either is missing nothing is offered (fail closed). The primary is
 * always part of the list, empty codes are dropped and duplicates collapse.
 */
export function resolveTranslationLocales(
    modal: { primary_locale?: string; locales?: string[] } | null | undefined,
): { primary?: string; locales?: string[] } {
    const primary = baseLanguage(modal?.primary_locale)
    if (!primary || !Array.isArray(modal?.locales)) return {}
    const locales = Array.from(new Set([primary, ...modal.locales.map(baseLanguage)])).filter(Boolean)
    return { primary, locales }
}
