import { useCallback, useEffect, useRef, useState } from 'react'
// Per-file imports (never the barrel): see metacore-ui-budget.test.ts.
import { Alert, AlertDescription } from '@asteby/metacore-ui/primitives/alert'
import { Button } from '@asteby/metacore-ui/primitives/button'
import { destinationErrorKind, type StorefrontDestination, type StorefrontDestinationProfile } from '@asteby/storefront'
import { CartProvider, useCart, useOptionalCart, type CartContextValue, type CartProviderProps } from '../cart.js'
import { CART_COOKIE_NAME, type CartCookieOptions } from '../cookie.js'
import { assertSafeDestinationCode } from './choice.js'
import { useDestination } from './context.js'
import { useDestinationText, type DestinationTextProps } from './text.js'

/**
 * Name of the cart cookie of a destination: `sf_cart.<code>`. The profile's default destination keeps the plain name
 * (`sf_cart`) so carts opened before destinations existed keep working. Pure: loaders use it to read/write the same cookie.
 */
export function destinationCartCookieName(
  destination: Pick<StorefrontDestination, 'code'>,
  profile: Pick<StorefrontDestinationProfile, 'default_destination'>,
  base: string = CART_COOKIE_NAME,
): string {
  const code = assertSafeDestinationCode(destination.code)
  return code === profile.default_destination ? base : `${base}.${code}`
}

export type DestinationCartProviderProps = Omit<CartProviderProps, 'cookie'> & {
  /** Cookie settings except the name, which is the destination's. `false` disables the cookie. */
  cookie?: Omit<CartCookieOptions, 'name'> | false
  /** Base name (default `sf_cart`). */
  cookieBase?: string
}

/** `CartProvider` whose cookie is the one of the page's destination (`destinationCartCookieName`). */
export function DestinationCartProvider({ cookie, cookieBase, ...rest }: DestinationCartProviderProps) {
  const { destination, profile } = useDestination()
  const name = destinationCartCookieName(destination, profile, cookieBase)
  return <CartProvider {...rest} cookie={cookie === false ? false : { ...cookie, name }} />
}

/** Line to re-create in another cart: a variant and a quantity, never a price. */
export type RehomeLine = { variant_id: string; quantity: number }
export type RehomeResult = { moved: RehomeLine[]; skipped: RehomeLine[] }

export type DestinationCart = {
  cart: CartContextValue
  destination: StorefrontDestination
  /** Cookie that holds this destination's cart id. */
  cookieName: string
  /** `409 cart_market_mismatch` was answered: the cart belongs to another destination or currency. */
  mismatch: boolean
  dismissMismatch: () => void
  /**
   * Drops the cart OPS refused and re-creates its lines (variant + quantity only, never prices) in a fresh cart of this
   * destination, one by one. A line OPS refuses (not sold here) is reported in `skipped`; amounts are never converted.
   */
  rehome: () => Promise<RehomeResult>
  /** The cart's lines are known, so `rehome` has something to move. `false` when the mismatch came while hydrating (no cart loaded). */
  canRehome: boolean
  rehoming: boolean
  /** «You have N items in {destination}» for a switch to `target`, or `null` when there is no open cart. Copies no price. */
  switchNotice: (target: Pick<StorefrontDestination, 'name'>) => string | null
}

/** Pieces in the open cart of the page's destination; `0` outside a `CartProvider`. */
export function useCartQuantity(): number {
  return useOptionalCart()?.totalQuantity ?? 0
}

/**
 * Cart of the active destination: its cookie name, typed handling of `cart_market_mismatch` (flag + `rehome`) and the notice
 * to show before leaving for another destination with a cart open. Must be used inside the cart provider.
 */
export function useDestinationCart(props: DestinationTextProps & { cookieBase?: string } = {}): DestinationCart {
  const cart = useCart()
  const { ctx, plural } = useDestinationText(props.messages)
  const handled = useRef(new WeakSet<Error>())
  const [mismatch, setMismatch] = useState(false)
  const [rehoming, setRehoming] = useState(false)

  useEffect(() => {
    const err = cart.error
    if (!err || handled.current.has(err)) return
    if (destinationErrorKind(err) === 'cart_mismatch') {
      handled.current.add(err)
      setMismatch(true)
    }
  }, [cart.error])

  const lines = cart.cart?.lines
  const cartRef = useRef(cart)
  cartRef.current = cart
  const rehome = useCallback(async (): Promise<RehomeResult> => {
    const wanted: RehomeLine[] = (lines ?? []).map((l) => ({ variant_id: l.merchandise.id, quantity: l.quantity }))
    setRehoming(true)
    try {
      if (cartRef.current.error) handled.current.add(cartRef.current.error)
      cartRef.current.clear()
      const moved: RehomeLine[] = []
      const skipped: RehomeLine[] = []
      for (const line of wanted) {
        const next = await cartRef.current.addLines([line])
        if (next?.lines.some((l) => l.merchandise.id === line.variant_id)) moved.push(line)
        else skipped.push(line)
      }
      setMismatch(false)
      return { moved, skipped }
    } finally {
      setRehoming(false)
    }
  }, [lines])

  const quantity = cart.totalQuantity
  return {
    cart,
    destination: ctx.destination,
    cookieName: destinationCartCookieName(ctx.destination, ctx.profile, props.cookieBase),
    mismatch,
    dismissMismatch: () => setMismatch(false),
    rehome,
    canRehome: (lines?.length ?? 0) > 0,
    rehoming,
    switchNotice: (target) => (quantity > 0 ? plural('cart.notice', quantity, { destination: ctx.destination.name, target: target.name }) : null),
  }
}

export type CartMismatchAlertProps = DestinationTextProps & {
  className?: string
  /** Called with the result after the shopper moves their items. */
  onRehomed?: (result: RehomeResult) => void
}

/** Alert for a `cart_market_mismatch`: says the cart is from another destination and offers to move its lines here. Renders nothing otherwise. */
export function CartMismatchAlert({ messages, className, onRehomed }: CartMismatchAlertProps) {
  const { mismatch, rehome, canRehome, rehoming, destination, dismissMismatch } = useDestinationCart({ messages })
  const { t, plural } = useDestinationText(messages)
  const [skipped, setSkipped] = useState(0)
  if (!mismatch && skipped === 0) return null
  return (
    <Alert role="status" className={className} data-sf-destination-cart-alert="">
      <AlertDescription>
        {mismatch ? <p>{t('cart.mismatch')}</p> : <p>{plural('cart.skipped', skipped, { destination: destination.name })}</p>}
        {mismatch ? (
          <div className="flex gap-2">
            {canRehome ? (
            <Button
              type="button"
              size="sm"
              disabled={rehoming}
              onClick={async () => {
                const result = await rehome()
                setSkipped(result.skipped.length)
                onRehomed?.(result)
              }}
            >
              {rehoming ? t('cart.rehoming') : t('cart.rehome', { destination: destination.name })}
            </Button>
            ) : null}
            <Button type="button" size="sm" variant="outline" onClick={dismissMismatch}>
              {t('cart.stay')}
            </Button>
          </div>
        ) : null}
      </AlertDescription>
    </Alert>
  )
}
