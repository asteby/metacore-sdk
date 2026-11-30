import { useCallback, useMemo } from 'react'
// Per-file import (never the barrel): see metacore-ui-budget.test.ts.
import { Alert, AlertDescription } from '@asteby/metacore-ui/primitives/alert'
import { cartCurrency, cartMatchesDestination, paymentBlock, type Cart, type Money as MoneyData, type PaymentBlock, type PaymentMethods } from '@asteby/storefront'
import { useOptionalCart } from '../cart.js'
import { formatMoneyDisplay, type FormatMoneyDisplayOptions } from '../money-format.js'
import { useDestination } from './context.js'
import { useDestinationText, type DestinationTextProps } from './text.js'

export type DestinationCurrency = {
  /** Locale of the destination page: how figures are written. */
  locale: string
  /** Currency the destination charges in. NOT used to format an amount: every amount keeps its own `currency_code`. */
  currency: string
  /** Formats `money` with the destination locale and the currency OF THE AMOUNT. No conversion, ever. */
  format: (money: MoneyData, options?: FormatMoneyDisplayOptions) => string
  /** `true` when the amount is in a currency other than the destination's (show it with its code, e.g. `currencyDisplay="international"`). */
  isForeign: (money: Pick<MoneyData, 'currency_code'>) => boolean
  /** The open cart is in another currency than the destination's: charging is blocked (the cart was built with another destination's prices). */
  cartCurrencyMismatch: boolean
}

/**
 * Money helpers of the destination: locale from the destination, currency from the amount. `cartCurrencyMismatch` applies the
 * charge-block policy of `@asteby/storefront` (`cartMatchesDestination`) to the cart of the provider, if any.
 */
export function useCurrency(): DestinationCurrency {
  const { locale, currency, destination } = useDestination()
  const cart = useOptionalCart()?.cart ?? null
  const format = useCallback((money: MoneyData, options?: FormatMoneyDisplayOptions) => formatMoneyDisplay(money, locale, options), [locale])
  return useMemo(
    () => ({
      locale,
      currency,
      format,
      isForeign: (money) => money.currency_code.toUpperCase() !== currency,
      cartCurrencyMismatch: !cartMatchesDestination(cart, destination),
    }),
    [locale, currency, format, cart, destination],
  )
}

/** Why charging is blocked in the active destination (`paymentBlock` of `@asteby/storefront`), or `null`. Never converts. */
export function usePaymentBlock(payment: Pick<PaymentMethods, 'methods' | 'market' | 'destination'>, cart?: Pick<Cart, 'currency_code' | 'cost'> | null): PaymentBlock | null {
  const { destination } = useDestination()
  const fromProvider = useOptionalCart()?.cart ?? null
  return paymentBlock(payment, cart === undefined ? fromProvider : cart, destination)
}

export type PaymentBlockAlertProps = DestinationTextProps & {
  block: PaymentBlock | null
  /** Cart whose currency is quoted in the `currency` message (default: the provider's). */
  cart?: Pick<Cart, 'currency_code' | 'cost'> | null
  className?: string
}

const KEY = { destination: 'payment.destination', none: 'payment.none', currency: 'payment.currency' } as const

/** Explains a payment block. Renders nothing when `block` is `null`. */
export function PaymentBlockAlert({ block, cart, messages, className }: PaymentBlockAlertProps) {
  const { ctx, t } = useDestinationText(messages)
  const fromProvider = useOptionalCart()?.cart ?? null
  if (!block) return null
  return (
    <Alert variant="destructive" className={className} data-sf-payment-block={block}>
      <AlertDescription>
        <p>{t(KEY[block], { currency: ctx.currency, cartCurrency: cartCurrency(cart === undefined ? fromProvider : cart) ?? '' })}</p>
      </AlertDescription>
    </Alert>
  )
}
