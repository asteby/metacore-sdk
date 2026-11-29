import { useCallback, useMemo, useState } from 'react'

/**
 * One entry of `_translation_patches`. `expected` is the value the operator saw
 * (compare-and-set); `value: null` deletes the translation.
 */
export interface TranslationPatch {
    locale: string
    field: string
    expected: string | null
    value: string | null
}

/** Field and language a server conflict or validation error points at. */
export interface TranslationTarget {
    field: string
    locale: string
}

export interface TranslationConflict extends TranslationTarget {
    /** Value now stored on the server, when the 409 body carries it. */
    current?: string | null
}

export interface UseTranslationDraftsOptions {
    /** Source language of the record (kept in the regular form values). */
    primaryLocale?: string
    /** Languages the branch edits; fewer than two disables the feature. */
    locales?: string[]
    /** Field keys that accept translations (metadata `translation_fields`). */
    fields?: string[]
    /** The record's stored `translations` map (object or JSON string). */
    translations?: unknown
}

export function storedTranslation(data: unknown, locale: string, field: string): string | null {
    if (typeof data === 'string') {
        try { data = JSON.parse(data) } catch { return null }
    }
    const value = (data as Record<string, Record<string, unknown>> | null)?.[locale]?.[field]
    return typeof value === 'string' ? value : null
}

const CONFLICT_CODE = 'translation_conflict'

function bodies(err: unknown): Array<Record<string, unknown>> {
    const root = ((err as any)?.response?.data ?? err) as Record<string, unknown> | null
    if (!root || typeof root !== 'object') return []
    const out = [root]
    for (const key of ['error', 'details', 'data', 'meta']) {
        const nested = root[key]
        if (nested && typeof nested === 'object' && !Array.isArray(nested)) out.push(nested as Record<string, unknown>)
    }
    return out
}

/** Reads a `translation_conflict` out of a failed save (axios error or envelope). */
export function parseTranslationConflict(err: unknown): TranslationConflict | null {
    const list = bodies(err)
    const isConflict = list.some(b => [b.code, b.error_code, b.error, b.reason].includes(CONFLICT_CODE))
    if (!isConflict) return null
    const pick = (key: string) => list.map(b => b[key]).find(v => typeof v === 'string') as string | undefined
    const field = pick('field')
    const locale = pick('locale')
    if (!field || !locale) return null
    const holder = list.find(b => 'current' in b)
    const current = holder && (typeof holder.current === 'string' || holder.current === null) ? holder.current : undefined
    return current === undefined ? { field, locale } : { field, locale, current }
}

/**
 * Where a validation error lives. A plain `<field>` key belongs to the source
 * language; `translations.<locale>.<field>` and `_translation_patches.<i>.*`
 * (resolved against `patches`) belong to a translation.
 */
function targetOf(key: string, patches: TranslationPatch[], primary: string): TranslationTarget {
    const byMap = /^translations\.([^.]+)\.(.+)$/.exec(key)
    if (byMap) return { locale: byMap[1], field: byMap[2] }
    const byPatch = /^_translation_patches\.(\d+)(?:\.|$)/.exec(key)
    if (byPatch && patches[Number(byPatch[1])]) {
        const { locale, field } = patches[Number(byPatch[1])]
        return { locale, field }
    }
    return { locale: primary, field: key }
}

/**
 * Per-language drafts for translatable fields. The source language stays in the
 * caller's form values; every other language lives here as a draft that
 * survives switching tabs. `patches` is what goes in `_translation_patches`:
 * untouched translations are omitted, an emptied stored one becomes
 * `value: null` (delete) and a changed one carries `expected` for
 * compare-and-set.
 */
export function useTranslationDrafts({ primaryLocale, locales, fields, translations }: UseTranslationDraftsOptions) {
    const [patches, setPatches] = useState<TranslationPatch[]>([])
    const [active, setActive] = useState<Record<string, string>>({})
    const [conflict, setConflict] = useState<TranslationConflict | null>(null)

    const enabled = !!primaryLocale && !!locales && locales.length > 1
    const fieldSet = useMemo(() => new Set(fields ?? []), [fields])
    const isTranslatable = useCallback((field: string) => enabled && fieldSet.has(field), [enabled, fieldSet])

    const locale = useCallback((field: string): string => {
        const chosen = active[field]
        return chosen && locales?.includes(chosen) ? chosen : primaryLocale ?? ''
    }, [active, locales, primaryLocale])

    const setLocale = useCallback((field: string, next: string) => {
        setActive(previous => ({ ...previous, [field]: next }))
    }, [])

    const read = useCallback((field: string, code: string): string => {
        const patch = patches.find(p => p.locale === code && p.field === field)
        return patch ? patch.value ?? '' : storedTranslation(translations, code, field) ?? ''
    }, [patches, translations])

    const write = useCallback((field: string, code: string, text: string) => {
        const expected = storedTranslation(translations, code, field)
        const value = text || null
        setPatches(previous => {
            const rest = previous.filter(p => p.locale !== code || p.field !== field)
            return expected === value ? rest : [...rest, { locale: code, field, expected, value }]
        })
        setConflict(previous => (previous && previous.field === field && previous.locale === code ? null : previous))
    }, [translations])

    const reset = useCallback(() => {
        setPatches([])
        setActive({})
        setConflict(null)
    }, [])

    /**
     * Routes a map of validation errors (keyed by form field) to the field
     * that renders them and jumps every affected field to the language it
     * refers to. Returns the map re-keyed by plain field.
     */
    const routeErrors = useCallback(<T,>(errors: Record<string, T>): Record<string, T> => {
        if (!enabled) return errors
        const out: Record<string, T> = {}
        const jumps: Record<string, string> = {}
        for (const [key, error] of Object.entries(errors)) {
            const target = targetOf(key, patches, primaryLocale!)
            if (!fieldSet.has(target.field) || !locales!.includes(target.locale)) { out[key] = error; continue }
            out[target.field] = error
            jumps[target.field] = target.locale
        }
        if (Object.keys(jumps).length > 0) setActive(previous => ({ ...previous, ...jumps }))
        return out
    }, [enabled, fieldSet, locales, patches, primaryLocale])

    /**
     * Handles a failed save. On a `translation_conflict` it jumps to the field
     * and language, keeps the operator's text as the draft and, when the
     * server reports the value now stored, rebases `expected` so the next
     * save is an explicit overwrite. Returns the conflict, or null when the
     * error is something else.
     */
    const handleConflict = useCallback((err: unknown): TranslationConflict | null => {
        const found = parseTranslationConflict(err)
        if (!found || !isTranslatable(found.field)) return null
        setActive(previous => ({ ...previous, [found.field]: found.locale }))
        if (found.current !== undefined) {
            setPatches(previous => previous.map(p =>
                p.field === found.field && p.locale === found.locale ? { ...p, expected: found.current ?? null } : p))
        }
        setConflict(found)
        return found
    }, [isTranslatable])

    return { enabled, primaryLocale, locales, isTranslatable, locale, setLocale, read, write, patches, conflict, routeErrors, handleConflict, reset }
}

export type TranslationDrafts = ReturnType<typeof useTranslationDrafts>
