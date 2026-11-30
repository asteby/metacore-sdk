// Money primitives shared by every renderer that prints an amount: the table
// cell, the footer total, the kanban lane header and the record dialog.
//
// Rules this module locks (one place, so the surfaces cannot drift):
//   - An amount is printed in the currency OF ITS ROW: the column named by
//     `styleConfig.currency_field` (stamped by the kernel), else the column's
//     fixed currency, else by convention a `currency_code` / `currency` /
//     `moneda` column of the row. The convention applies ONLY when the column
//     names no source: a column that declares `currency_field` and whose row
//     leaves it empty never borrows ANOTHER column's code (it may be a
//     different currency, e.g. a base amount next to a source-currency code).
//     Only a row that carries NO code falls back to
//     the scope currency, and the scope currency is NEVER the organization's
//     when the host could not name one (an "all branches" view): then the number
//     prints neutral with a "sin moneda" marker. Nothing is ever invented
//     (no MXN, no USD).
//   - NEVER an implicit conversion: amounts of different currencies are never
//     added together — a total is one figure per currency. The group with NO
//     currency is always its own line ("sin moneda" / "no currency"), never
//     joined to a real currency, in the list footer and in the board lanes.
//   - The "no currency" marker is translated (es/en) through the host's i18n
//     (key `money.no_currency`) and `noCurrencyLabel` overrides it.
//   - NEVER throws: an invalid / non-ISO / empty code renders `<code> 1,234.56`.
import * as ReactI18next from 'react-i18next'
import type { ColumnDefinition } from './types'
import { getNestedValue, styleCfg } from './dynamic-columns-helpers'
import { baseLanguage, bundledTranslator, type TranslationBundles } from './bundled-translation'

/**
 * Row columns that, by convention, hold a row's ISO currency when the metadata
 * does not name one. Strongest first. Only a 3-letter alphabetic value counts,
 * so an unrelated `currency` column (a label, an id) is never read as a code.
 */
export const CONVENTION_CURRENCY_FIELDS = ['currency_code', 'currency', 'moneda'] as const

/** Host i18n key of the marker; the host can override it per tenant. */
export const NO_CURRENCY_KEY = 'money.no_currency'

/** Marker printed next to an amount whose currency cannot be known, per language. */
export const NO_CURRENCY_BUNDLES: TranslationBundles = {
    es: { [NO_CURRENCY_KEY]: 'sin moneda' },
    en: { [NO_CURRENCY_KEY]: 'no currency' },
}

/** Spanish text of the marker (the default language of the bundle). */
export const NO_CURRENCY_LABEL = NO_CURRENCY_BUNDLES.es[NO_CURRENCY_KEY]

interface HostI18nLike {
    language?: string
    isInitialized?: boolean
    exists?: (key: string, opts?: Record<string, unknown>) => boolean
    t?: (key: string, opts?: Record<string, unknown>) => unknown
}

/** The host's global i18next instance, or undefined when there is none (or react-i18next is stubbed). */
function hostI18n(): HostI18nLike | undefined {
    try {
        return (ReactI18next.getI18n?.() as unknown as HostI18nLike | undefined) ?? undefined
    } catch {
        return undefined
    }
}

/**
 * The marker in the host's language (its i18next, else `<html lang>`, else
 * Spanish), the host's own `money.no_currency` string winning when it has one.
 * `language` forces the bundled text (tests, previews). Pure: usable outside React.
 */
export function noCurrencyLabelFor(language?: string): string {
    const host = hostI18n()
    const html = typeof document !== 'undefined' ? document.documentElement?.lang ?? '' : ''
    const lang = baseLanguage(language || host?.language || html) || 'es'
    if (
        !language &&
        host &&
        host.isInitialized !== false &&
        typeof host.t === 'function' &&
        host.exists?.(NO_CURRENCY_KEY, { lng: lang })
    ) {
        const out = host.t(NO_CURRENCY_KEY, { lng: lang })
        if (typeof out === 'string' && out !== '' && out !== NO_CURRENCY_KEY) return out
    }
    return bundledTranslator(NO_CURRENCY_BUNDLES, lang, 'es')(NO_CURRENCY_KEY)
}

const ISO_LIKE = /^[A-Za-z]{3}$/
const DEFAULT_DECIMALS = 2
/** Intl rejects fraction digits outside 0..20 (RangeError). */
const MAX_DECIMALS = 20

export interface FormatMoneyOptions {
    /** Fraction digits. Default 2. */
    decimals?: number
    /** The value is stored in minor units (cents): divided by 10^decimals first. */
    minorUnits?: boolean
    /** BCP-47 number locale (the org's override already applied by the caller). */
    locale?: string
    /** Currency of the scope (single active branch) used when `code` is empty. */
    fallback?: string
    /** Text next to an amount with no resolvable currency. Default: translated "sin moneda" / "no currency". */
    noCurrencyLabel?: string
    /** UI language for the default marker; default the host's. */
    language?: string
}

function plainNumber(
    num: number,
    locale: string | undefined,
    fraction: Intl.NumberFormatOptions,
    decimals: number,
): string {
    try {
        return new Intl.NumberFormat(locale, fraction).format(num)
    } catch {
        return num.toFixed(decimals)
    }
}

/** A code as the user wrote it: trimmed string, '' for anything else. */
export function currencyCode(v: unknown): string {
    return typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : ''
}

/** Normalized grouping key (`upper(trim())`), the same the aggregate endpoint emits. */
export function currencyKey(v: unknown): string {
    return currencyCode(v).toUpperCase()
}

function clampDecimals(d: unknown): number {
    const n = typeof d === 'number' ? d : Number(d)
    if (!Number.isFinite(n)) return DEFAULT_DECIMALS
    return Math.min(MAX_DECIMALS, Math.max(0, Math.trunc(n)))
}

/**
 * The numeric amount to print (minor units already scaled), or null when the
 * value is empty / not a number — callers decide how an absent amount reads.
 */
export function toMoneyNumber(
    amount: unknown,
    opts: Pick<FormatMoneyOptions, 'decimals' | 'minorUnits'> = {},
): number | null {
    if (amount === null || amount === undefined || amount === '') return null
    const raw = typeof amount === 'number' ? amount : Number(amount)
    if (!Number.isFinite(raw)) return null
    return opts.minorUnits ? raw / Math.pow(10, clampDecimals(opts.decimals)) : raw
}

/**
 * Formats `amount` in `code`. Never throws; returns '' when the amount is not
 * numeric (the caller prints its own empty marker). A blank `code` takes the
 * scope currency (`opts.fallback`); with neither, the number prints neutral
 * followed by the "sin moneda" marker (never a guessed currency). A code Intl
 * rejects renders verbatim before the number (`Bs 1,234.56`).
 */
export function formatMoney(amount: unknown, code: unknown, opts: FormatMoneyOptions = {}): string {
    const decimals = clampDecimals(opts.decimals)
    const num = toMoneyNumber(amount, { decimals, minorUnits: opts.minorUnits })
    if (num === null) return ''
    const active = currencyCode(code) || currencyCode(opts.fallback)
    const locale = opts.locale || undefined
    const fraction = { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
    if (!active) return `${plainNumber(num, locale, fraction, decimals)} ${opts.noCurrencyLabel || noCurrencyLabelFor(opts.language)}`
    try {
        return new Intl.NumberFormat(locale, { style: 'currency', currency: active, ...fraction }).format(num)
    } catch {
        // Non-ISO code (a custom tender label, a malformed value): keep it verbatim.
        return `${active} ${plainNumber(num, locale, fraction, decimals)}`
    }
}

/** The sibling column a money column names for its per-row currency ('' when it has none). */
export function columnCurrencyField(col: Pick<ColumnDefinition, 'styleConfig'>): string {
    const field = styleCfg(col, 'currency_field', 'currencyField')
    return typeof field === 'string' ? field.trim() : ''
}

/**
 * The print options a money column declares (`decimals`, `minor_units`), so
 * every surface (cell, footer, card, diff) reads them the same way.
 */
export function columnMoneyOptions(
    col: Pick<ColumnDefinition, 'styleConfig'>,
    locale?: string,
): FormatMoneyOptions {
    return {
        decimals: styleCfg(col, 'decimals') ?? DEFAULT_DECIMALS,
        minorUnits: styleCfg(col, 'minor_units', 'minorUnits') === true,
        locale,
    }
}

/** The currency a row carries by convention (`currency_code`, `currency`, `moneda`), '' when none. */
export function conventionRowCurrency(row: unknown): string {
    for (const field of CONVENTION_CURRENCY_FIELDS) {
        const code = currencyCode(getNestedValue(row, field))
        if (ISO_LIKE.test(code)) return code
    }
    return ''
}

/**
 * The currency of ONE row's amount, the single rule every surface shares:
 * the column the money column names in `styleConfig.currency_field`; else the
 * column's fixed `currency`; else, ONLY when the column names no source, the
 * row's conventional currency column; else `fallback` (the scope currency, only
 * when the host could name one). A column that declares its source and finds it
 * empty NEVER reads another column (it could hold a different currency).
 * Returns '' when none resolves: NEVER the organization's currency and never a
 * guessed one; `formatMoney` then prints the neutral "no currency" form.
 */
export function rowCurrency(
    col: Pick<ColumnDefinition, 'styleConfig'>,
    row: unknown,
    fallback?: string,
): string {
    const field = columnCurrencyField(col)
    const fromRow = field ? currencyCode(getNestedValue(row, field)) : ''
    return (
        fromRow ||
        currencyCode(styleCfg(col, 'currency')) ||
        (field ? '' : conventionRowCurrency(row)) ||
        currencyCode(fallback)
    )
}

/**
 * Applies the model-level `currency_field` the server serves at the root of the
 * metadata to every money column that names no source of its own and has no
 * fixed currency, so the cell, the footer and the lane totals read ONE column.
 * Returns the same object when nothing changes.
 */
export function withRootCurrencyField<M extends { currency_field?: string; columns?: ColumnDefinition[] }>(
    meta: M,
): M
export function withRootCurrencyField<M extends { currency_field?: string; columns?: ColumnDefinition[] }>(
    meta: M | null,
): M | null
export function withRootCurrencyField<M extends { currency_field?: string; columns?: ColumnDefinition[] }>(
    meta: M | null,
): M | null {
    const root = typeof meta?.currency_field === 'string' ? meta.currency_field.trim() : ''
    if (!meta || !root || !meta.columns) return meta
    let changed = false
    const columns = meta.columns.map((c) => {
        const money = (c.cellStyle ?? c.type) === 'currency'
        if (!money || columnCurrencyField(c) || currencyCode(styleCfg(c, 'currency'))) return c
        changed = true
        return { ...c, styleConfig: { ...(c.styleConfig ?? {}), currency_field: root } }
    })
    return changed ? { ...meta, columns } : meta
}

/** One figure of a per-currency total. */
export interface CurrencyTotal {
    /** Normalized (upper-case) currency code. */
    code: string
    value: number
}

/**
 * Turns a `{ <code|''>: amount }` map (the aggregate endpoint's
 * `meta.by_currency[col]`) into display lines: the scope currency first, the
 * rest alphabetically, and the '' group (rows with no code) ALWAYS last and
 * apart: it never joins a real currency (not even the scope's). Non-numeric
 * entries are dropped. Amounts of different currencies are NEVER merged.
 */
export function currencyTotalLines(
    groups: Record<string, unknown> | null | undefined,
    scope: unknown,
): CurrencyTotal[] {
    if (!groups || typeof groups !== 'object' || Array.isArray(groups)) return []
    const scopeKey = currencyKey(scope)
    const merged = new Map<string, number>()
    for (const [rawCode, rawValue] of Object.entries(groups)) {
        const n = toMoneyNumber(rawValue)
        if (n === null) continue
        const code = currencyKey(rawCode)
        // Same-currency rounding noise (0.1 + 0.2) is trimmed; different codes never meet.
        merged.set(code, Number(((merged.get(code) ?? 0) + n).toFixed(10)))
    }
    return [...merged.entries()]
        .map(([code, value]) => ({ code, value }))
        .sort((a, b) =>
            a.code === b.code
                ? 0
                : a.code === ''
                  ? 1
                  : b.code === ''
                    ? -1
                    : a.code === scopeKey
                      ? -1
                      : b.code === scopeKey
                        ? 1
                        : a.code.localeCompare(b.code),
        )
}

/**
 * Shifts one currency group of a per-currency total map by `delta`, returning a
 * new map. Groups that land on zero are dropped so a lane that lost its last
 * card in a currency stops listing it.
 */
export function addToCurrencyGroup(
    groups: Record<string, number> | undefined,
    code: unknown,
    delta: number,
): Record<string, number> {
    const key = currencyKey(code)
    const next = { ...(groups ?? {}) }
    const sum = Number(((next[key] ?? 0) + delta).toFixed(10))
    if (sum === 0) delete next[key]
    else next[key] = sum
    return next
}
