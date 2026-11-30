// Money primitives shared by every renderer that prints an amount: the table
// cell, the footer total, the kanban lane header and the record dialog.
//
// Rules this module locks (one place, so the surfaces cannot drift):
//   - An amount is printed in the currency OF ITS ROW (`styleConfig.currency_field`,
//     stamped by the kernel on money columns); only a row with no code falls
//     back to the column's fixed currency, then to the scope currency.
//   - NEVER an implicit conversion: amounts of different currencies are never
//     added together — a total is one figure per currency.
//   - NEVER throws: an invalid / non-ISO / empty code renders `<code> 1,234.56`.
import type { ColumnDefinition } from './types'
import { getNestedValue, styleCfg } from './dynamic-columns-helpers'

/** Last-resort currency when neither the row, the column nor the scope gives one. */
const LAST_RESORT_CURRENCY = 'USD'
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
    /** Currency of the scope (active branch / org) used when `code` is empty. */
    fallback?: string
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
 * scope currency (`opts.fallback`); a code Intl rejects renders verbatim before
 * the number (`Bs 1,234.56`).
 */
export function formatMoney(amount: unknown, code: unknown, opts: FormatMoneyOptions = {}): string {
    const decimals = clampDecimals(opts.decimals)
    const num = toMoneyNumber(amount, { decimals, minorUnits: opts.minorUnits })
    if (num === null) return ''
    const active = currencyCode(code) || currencyCode(opts.fallback) || LAST_RESORT_CURRENCY
    const locale = opts.locale || undefined
    const fraction = { minimumFractionDigits: decimals, maximumFractionDigits: decimals }
    try {
        return new Intl.NumberFormat(locale, { style: 'currency', currency: active, ...fraction }).format(num)
    } catch {
        // Non-ISO code (a custom tender label, a malformed value): keep it verbatim.
        let plain: string
        try {
            plain = new Intl.NumberFormat(locale, fraction).format(num)
        } catch {
            plain = num.toFixed(decimals)
        }
        return `${active} ${plain}`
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

/**
 * The currency of ONE row's amount: the sibling column the money column names
 * in `styleConfig.currency_field`; when the row carries none, the column's
 * fixed `currency`, then `fallback` (the scope currency), then 'USD'.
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
        currencyCode(fallback) ||
        LAST_RESORT_CURRENCY
    )
}

/** One figure of a per-currency total. */
export interface CurrencyTotal {
    /** Normalized (upper-case) currency code. */
    code: string
    value: number
}

/**
 * Turns a `{ <code|''>: amount }` map (the aggregate endpoint's
 * `meta.by_currency[col]`) into display lines: the '' group (rows with no code)
 * joins the scope currency, the scope currency comes first, the rest
 * alphabetically. Non-numeric entries are dropped. Amounts of different
 * currencies are NEVER merged.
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
        const code = currencyKey(rawCode) || scopeKey
        // Same-currency rounding noise (0.1 + 0.2) is trimmed; different codes never meet.
        merged.set(code, Number(((merged.get(code) ?? 0) + n).toFixed(10)))
    }
    return [...merged.entries()]
        .map(([code, value]) => ({ code, value }))
        .sort((a, b) =>
            a.code === scopeKey ? -1 : b.code === scopeKey ? 1 : a.code.localeCompare(b.code),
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
