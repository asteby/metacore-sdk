/**
 * Language code without region or script: `es-MX` -> `es`, `pt_BR` -> `pt`.
 * Translation patches are keyed by this bare code.
 */
export function baseLocale(code: string): string {
    return code.trim().split(/[-_]/)[0].toLowerCase()
}

/**
 * Locales for per-field translations. The modal metadata is the single
 * source; the branch destination only fills in while it is still loading,
 * normalized to the same bare codes.
 */
export function resolveTranslationLocales(
    modal: { primary_locale?: string; locales?: string[] } | null | undefined,
    destination: { primaryLocale?: string; locales?: string[] } | null | undefined,
): { primary?: string; locales?: string[] } {
    const primary = modal?.primary_locale ?? destination?.primaryLocale
    const locales = modal?.locales ?? destination?.locales
    return {
        primary: primary ? baseLocale(primary) : undefined,
        locales: locales ? Array.from(new Set(locales.map(baseLocale))) : undefined,
    }
}
