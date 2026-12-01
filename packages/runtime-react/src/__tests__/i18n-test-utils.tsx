// Test helper: a REAL i18next instance loaded with the SDK's own en/es bundles
// (packages/i18n), so tests assert the strings users actually see and a missing
// key fails instead of silently showing its `defaultValue`.
import * as React from 'react'
import { createInstance } from 'i18next'
import { I18nextProvider, initReactI18next } from 'react-i18next'
import { render, type RenderResult } from '@testing-library/react'
import en from '../../../i18n/src/locales/en.json'
import es from '../../../i18n/src/locales/es.json'
import axe from 'axe-core'

export { en, es }

/**
 * `missingKeyHandler` collects keys that were asked for but are not in the
 * bundle, so a test can assert none were missing.
 */
export function makeI18n(lng: 'en' | 'es') {
    const missing: string[] = []
    const i18n = createInstance()
    void i18n.use(initReactI18next).init({
        lng,
        fallbackLng: false,
        initAsync: false,
        resources: { en: { translation: en }, es: { translation: es } },
        interpolation: { escapeValue: false },
        saveMissing: true,
        missingKeyHandler: (_l: readonly string[], _ns: string, key: string) => {
            missing.push(key)
        },
    })
    return { i18n, missing }
}

export function renderI18n(ui: React.ReactElement, lng: 'en' | 'es' = 'es'): RenderResult & { missing: string[] } {
    const { i18n, missing } = makeI18n(lng)
    const wrap = (node: React.ReactElement) => <I18nextProvider i18n={i18n}>{node}</I18nextProvider>
    const r = render(wrap(ui))
    return {
        ...r,
        missing,
        rerender: (next: React.ReactElement) => r.rerender(wrap(next)),
    }
}

/** axe violations (contrast and landmark rules need real layout/CSS: off in happy-dom). */
export async function axeViolations(container: HTMLElement): Promise<string[]> {
    const r = await axe.run(container, {
        rules: { 'color-contrast': { enabled: false }, region: { enabled: false } },
    })
    return r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)
}

/** Flattens a nested JSON object into dotted leaf keys. */
export function leafKeys(obj: unknown, prefix = ''): string[] {
    if (obj === null || typeof obj !== 'object') return [prefix]
    return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) =>
        leafKeys(v, prefix ? `${prefix}.${k}` : k),
    )
}
