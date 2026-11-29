import { expect, it } from 'vitest'
import { baseLocale, resolveTranslationLocales } from './locale-code'

it('drops region and script', () => {
    expect(baseLocale('es-MX')).toBe('es')
    expect(baseLocale('PT_br')).toBe('pt')
    expect(baseLocale('en')).toBe('en')
})

it('prefers the modal metadata over the destination', () => {
    expect(resolveTranslationLocales(
        { primary_locale: 'es', locales: ['es', 'en'] },
        { primaryLocale: 'es-MX', locales: ['es-MX', 'en-US'] },
    )).toEqual({ primary: 'es', locales: ['es', 'en'] })
})

it('falls back to the normalized destination while the modal loads', () => {
    expect(resolveTranslationLocales(null, { primaryLocale: 'es-MX', locales: ['es-MX', 'es-US', 'en'] }))
        .toEqual({ primary: 'es', locales: ['es', 'en'] })
    expect(resolveTranslationLocales(null, null)).toEqual({ primary: undefined, locales: undefined })
})
