import { expect, it } from 'vitest'
import { resolveTranslationLocales } from './locale-code'

it('reads primary and locales from the modal as bare codes', () => {
    expect(resolveTranslationLocales({ primary_locale: 'es', locales: ['es', 'en'] }))
        .toEqual({ primary: 'es', locales: ['es', 'en'] })
    expect(resolveTranslationLocales({ primary_locale: 'es-MX', locales: ['es-MX', 'pt_BR', 'EN-us'] }))
        .toEqual({ primary: 'es', locales: ['es', 'pt', 'en'] })
})

it('collapses duplicates that differ by case or region and drops empty codes', () => {
    expect(resolveTranslationLocales({ primary_locale: 'es', locales: ['ES-mx', 'es', '', ' ', 'en'] }))
        .toEqual({ primary: 'es', locales: ['es', 'en'] })
})

it('keeps the primary inside the list', () => {
    expect(resolveTranslationLocales({ primary_locale: 'es', locales: ['en-US'] }))
        .toEqual({ primary: 'es', locales: ['es', 'en'] })
})

it('offers nothing when the modal lacks primary or locales', () => {
    expect(resolveTranslationLocales(null)).toEqual({})
    expect(resolveTranslationLocales({ locales: ['es', 'en'] })).toEqual({})
    expect(resolveTranslationLocales({ primary_locale: 'es' })).toEqual({})
    expect(resolveTranslationLocales({ primary_locale: '', locales: ['es'] })).toEqual({})
})
