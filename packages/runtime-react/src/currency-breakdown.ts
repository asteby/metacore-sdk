// Subido desde Ops (features/dashboard/currency-breakdown.ts): misma logica, ahora en el SDK.
/**
 * Desglose por moneda de un widget de dinero del tablero (puro, sin React).
 *
 * El backend (WidgetData) agrega, SIN cambiar lo existente:
 *   - `currency`    cuando todas las filas son de UNA moneda;
 *   - `by_currency` cuando hay varias (y entonces no hay `value` unico);
 *   - `by_branch`   el detalle por sucursal en «Todas».
 * Las monedas distintas NUNCA se convierten ni se suman. La unica union es la de
 * un grupo sin moneda ('') con la moneda del alcance de UNA sucursal activa (es la
 * misma moneda). En «Todas» (cuando hay detalle por sucursal) el grupo sin moneda
 * queda aparte, como «Sin moneda»: abarca filas de sucursales con monedas
 * distintas y asignarlo a la de la organizacion pondria dolares bajo pesos.
 */
import type { WidgetBranchValue, WidgetCurrencySeries, WidgetCurrencyValue, WidgetData, WidgetSeriesPoint } from './dashboard-types'

export const MIXED_CURRENCIES_REASON = 'mixed_currencies'
export const TOO_MANY_CURRENCIES_REASON = 'too_many_currencies'
export const TOO_MANY_BRANCHES_REASON = 'too_many_branches'

/** Razones del backend que significan «no hay un total honesto que mostrar». */
export type CurrencyGuardReason =
  | typeof MIXED_CURRENCIES_REASON
  | typeof TOO_MANY_CURRENCIES_REASON
  | typeof TOO_MANY_BRANCHES_REASON

export function isCurrencyGuardReason(reason: string | undefined): reason is CurrencyGuardReason {
  return (
    reason === MIXED_CURRENCIES_REASON ||
    reason === TOO_MANY_CURRENCIES_REASON ||
    reason === TOO_MANY_BRANCHES_REASON
  )
}

/**
 * Moneda a la que se une el grupo sin moneda: la del alcance, salvo en «Todas»
 * (hay `by_branch`), donde queda aparte (cadena vacia).
 */
export function unknownCurrencyScope(
  byBranch: readonly BranchValue[] | undefined,
  scope: string | undefined,
): string {
  return byBranch?.length ? '' : (scope ?? '')
}

export type CurrencyValue = WidgetCurrencyValue

export type BranchValue = WidgetBranchValue

/** Alias kept for hosts that imported it from their own copy: the fields now live in `WidgetData`. */
export type DashboardWidgetData = WidgetData

const norm = (code: string | undefined | null): string => (code ?? '').trim().toUpperCase()

/**
 * Lineas de moneda listas para pintar: el grupo '' se une a `scope`, y el orden
 * es la moneda del alcance primero y luego de mayor a menor valor (alfabetico
 * en empate). Al unir dos grupos el delta se descarta (no hay razon honesta para
 * promediarlos).
 */
export function currencyLines(
  rows: readonly CurrencyValue[] | undefined,
  scope?: string,
  /** Moneda a la que se une el grupo sin moneda (ver unknownCurrencyScope). */
  unknownScope: string | undefined = scope,
): CurrencyValue[] {
  const scopeCode = norm(scope)
  const unknownCode = norm(unknownScope)
  const byCode = new Map<string, CurrencyValue>()
  for (const r of rows ?? []) {
    const code = norm(r.currency) || unknownCode
    const prev = byCode.get(code)
    if (!prev) {
      byCode.set(code, { currency: code, value: r.value, delta: r.delta })
      continue
    }
    const hasValue = typeof prev.value === 'number' || typeof r.value === 'number'
    byCode.set(code, { currency: code, value: hasValue ? (prev.value ?? 0) + (r.value ?? 0) : undefined })
  }
  return [...byCode.values()].sort((a, b) => {
    if (scopeCode && a.currency === scopeCode) return -1
    if (scopeCode && b.currency === scopeCode) return 1
    if (!a.currency !== !b.currency) return a.currency ? -1 : 1 // «Sin moneda» al final
    return (b.value ?? 0) - (a.value ?? 0) || a.currency.localeCompare(b.currency)
  })
}

export interface BranchGroup {
  currency: string
  cells: BranchValue[]
}

/** Detalle por sucursal agrupado por moneda (mismo orden que currencyLines). */
export function branchGroups(
  cells: readonly BranchValue[] | undefined,
  order: readonly CurrencyValue[],
  /** Igual que en currencyLines: moneda del grupo sin moneda ('' = queda aparte). */
  unknownScope?: string,
): BranchGroup[] {
  const unknownCode = norm(unknownScope)
  const merged = new Map<string, Map<string, BranchValue>>()
  for (const c of cells ?? []) {
    const code = norm(c.currency) || unknownCode
    const inCode = merged.get(code) ?? new Map<string, BranchValue>()
    const prev = inCode.get(c.branch_id)
    inCode.set(c.branch_id, prev ? { ...prev, value: prev.value + c.value } : { ...c, currency: code })
    merged.set(code, inCode)
  }
  return order
    .filter((o) => merged.has(o.currency))
    .map((o) => ({
      currency: o.currency,
      cells: [...merged.get(o.currency)!.values()].sort((a, b) => b.value - a.value),
    }))
}

/**
 * `series_by_currency` normalized to a list (accepts the array or the
 * `{ [currency]: points }` map), empty series dropped, the scope currency first
 * and then alphabetical. Currencies are NEVER merged except the '' group into
 * `scope`.
 */
export function currencySeriesList(
  data: Pick<WidgetData, 'series_by_currency'> | undefined,
  scope?: string,
): WidgetCurrencySeries[] {
  const raw = data?.series_by_currency
  if (!raw) return []
  const rows: WidgetCurrencySeries[] = Array.isArray(raw)
    ? raw
    : Object.entries(raw).map(([currency, series]) => ({ currency, series }))
  const scopeCode = norm(scope)
  const byCode = new Map<string, WidgetSeriesPoint[]>()
  for (const r of rows) {
    const code = norm(r.currency) || scopeCode
    byCode.set(code, [...(byCode.get(code) ?? []), ...(r.series ?? [])])
  }
  return [...byCode.entries()]
    .filter(([, series]) => series.length > 0)
    .map(([currency, series]) => ({ currency, series }))
    .sort((a, b) => {
      if (scopeCode && a.currency === scopeCode) return -1
      if (scopeCode && b.currency === scopeCode) return 1
      return a.currency.localeCompare(b.currency)
    })
}
