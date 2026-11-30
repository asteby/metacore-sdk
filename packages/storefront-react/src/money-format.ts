import { formatMoney, parseMoney, type FormatMoneyOptions, type Money as MoneyData } from '@asteby/storefront'

/**
 * How `<Money>` shows the currency, on top of the four `Intl` ones (`symbol | narrowSymbol | code | name`):
 * - `international`: the symbol of the currency in its international form (`en-US`: `$` USD, `MX$` MXN, `CA$` CAD,
 *   `€` EUR) always glued to the figure, whatever the locale does (es-MX writes `USD 5.00`, with a space). The same
 *   currency looks the same in every locale and two currencies sharing a `$` stay apart when one is `MX$`.
 * - `auto`: like `international`, except `homeCurrency` (the one the shopper thinks in), which gets the narrow symbol
 *   of the locale (`$`). A foreign currency whose symbol would equal the home one never renders the same: `$` becomes
 *   `<ISO country>$` (`US$`) and any other symbol falls back to the currency code. Without `homeCurrency` it is `symbol`.
 */
export type MoneyCurrencyDisplay = NonNullable<FormatMoneyOptions['currencyDisplay']> | 'auto' | 'international'

export type FormatMoneyDisplayOptions = Omit<FormatMoneyOptions, 'currencyDisplay'> & {
  currencyDisplay?: MoneyCurrencyDisplay
  /** Currency (ISO 4217) the shopper thinks in; only read by `currencyDisplay="auto"`. */
  homeCurrency?: string
}

const symbolOf = (locale: string | undefined, currency: string, display: 'symbol' | 'narrowSymbol'): string | null => {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: display }).formatToParts(0).find((p) => p.type === 'currency')?.value ?? null
  } catch {
    return null
  }
}

/** Figure of `money` in `locale` with the currency part replaced by `symbol`, glued to the figure (no space around it). */
function withSymbol(money: MoneyData, locale: string | undefined, symbol: string, whole: boolean): string {
  const parts = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: money.currency_code,
    ...(whole ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {}),
  }).formatToParts(parseMoney(money))
  return parts
    .filter((p, i) => !(p.type === 'literal' && /^\s+$/.test(p.value) && (parts[i - 1]?.type === 'currency' || parts[i + 1]?.type === 'currency')))
    .map((p) => (p.type === 'currency' ? symbol : p.value))
    .join('')
}

/**
 * `formatMoney` plus the `international` and `auto` currency displays. Any other option set is delegated to
 * `formatMoney` untouched, so the default output never changes.
 */
export function formatMoneyDisplay(money: MoneyData, locale?: string, options: FormatMoneyDisplayOptions = {}): string {
  const { currencyDisplay, homeCurrency, ...base } = options
  const isAuto = currencyDisplay === 'auto'
  if (currencyDisplay !== 'international' && !isAuto) return formatMoney(money, locale, { ...base, ...(currencyDisplay ? { currencyDisplay } : {}) })
  if (base.withoutCurrency) return formatMoney(money, locale, base)
  const code = money.currency_code.toUpperCase()
  const home = homeCurrency?.toUpperCase()
  if (isAuto && !home) return formatMoney(money, locale, base)
  if (isAuto && code === home) return formatMoney(money, locale, { ...base, currencyDisplay: 'narrowSymbol' })
  const value = Number(money.amount)
  if (!Number.isFinite(value)) return `${money.amount} ${money.currency_code}`
  const whole = Boolean(base.withoutTrailingZeros) && Number.isInteger(value)
  let symbol = symbolOf('en-US', code, 'symbol')
  if (symbol === null) return formatMoney(money, locale, base)
  if (isAuto && home) {
    const homeSymbol = symbolOf(locale, home, 'narrowSymbol')
    if (symbol === homeSymbol) symbol = symbol === '$' && /^[A-Z]{3}$/.test(code) ? `${code.slice(0, 2)}$` : code
  }
  try {
    return withSymbol(money, locale, symbol, whole)
  } catch {
    return formatMoney(money, locale, base)
  }
}
