/**
 * Cart lifecycle after OPS turns a cart into an order. Pure and framework-free: no React, no router, no cookies, no
 * `Response`. It decides WHAT happens to a cart the buyer's session still points at; the storefront decides HOW to show
 * it (redirect, cookie, notice text) from the returned outcome.
 *
 * Why it exists: OPS refuses to edit or pay a cart that is already an order ("the cart was converted into an order;
 * create a new one"), so a buyer whose payment was declined, cancelled or paid in another tab hit a dead end. Every store
 * grew its own copy of the fix; this is the superset of the three (Gods, Protek, 7Leguas). The one rule they share and
 * this module enforces: a cart is reopened with the same items ONLY when its order ended without a charge. A paid order
 * (`ordered`) or an attempt the bank can still approve (`paying`) is never copied: that would be buying or charging twice.
 *
 * Real differences between the stores, and where each now lives:
 * - Gods sent `replaces_checkout_id` and surfaced the refund of the old attempt; Protek/7Leguas knew neither. Here both
 *   are always computed from what OPS reports and the store ignores what it does not use. `replaces_checkout_id` is only
 *   sent for a `buyer_cancelled` checkout (or when the caller passes it), so older servers never get an unknown field.
 * - Protek/7Leguas told "declined" apart from "cancelled/expired"; Gods showed one notice. The outcome carries
 *   `reason: 'declined' | 'new'`; a store that does not distinguish treats both as reopened.
 * - Protek/7Leguas told a paid order from "OPS did not say" (`left.reason`); Gods sent both to one notice. The outcome
 *   carries the reason; the store may map both to the same notice.
 * - Protek/7Leguas also cleared the pay-session cookie when leaving a cart: a store concern (cookie), not here.
 * - A failed create with `already_paid` was `left` with the generic notice in Gods and unknown to the others; the code is
 *   OPS contract, so it is `ordered` here.
 * - 7Leguas alone had `reopenForEdit` (cart-page actions); Gods and Protek had `recoverConvertedCart` (single-line
 *   add/edit; 7Leguas lacked it). Both stay: they answer different calls.
 * - Protek/7Leguas `cartFate` had no `buyer_cancelled` rule: a cancelled checkout with an open attempt was `paying`
 *   there. Here it is `closed`: the cart is reopened and `replaces_checkout_id` is sent (Gods behaviour).
 * - `cartFate` lowercases the attempt status before comparing; none of the three stores did.
 * - The voucher URL goes through `safeHttpsUrl` (also rejects URLs carrying credentials), stricter than the stores' `https://` prefix check.
 * - The `paid` hook of Gods/`onPaid` of Protek/7Leguas (where to go once paid) is the caller's: see `PayingResolution`.
 */
import { checkoutNotice, type CheckoutNotice } from './checkout-notice.js'
import { isStorefrontError } from './errors.js'
import { safeHttpsUrl } from './payments.js'
import type { AddressInput, Cart, CartCheckoutState, CheckoutResult } from './types.js'

// --- Ports ------------------------------------------------------------------------------------------------------

/** What the lifecycle needs from the cart API. The storefront client's `carts` satisfies it. The setters are optional: without them that piece of buyer data is not carried over. */
export type CartsPort = {
  get(id: string): Promise<Cart | null>
  create(input: { lines: { variant_id: string; quantity: number }[]; replaces_checkout_id?: string }): Promise<Cart>
  setBuyer?(id: string, buyer: { email?: string | null; phone?: string | null }): Promise<Cart>
  setShippingAddress?(id: string, address: AddressInput): Promise<Cart>
  setDelivery?(id: string, delivery: { method: 'shipping' | 'pickup'; rate_id?: string; branch_id?: string }): Promise<Cart>
  setDiscountCodes?(id: string, codes: string[]): Promise<Cart>
}

/** `{ carts }` as the storefront client exposes it. */
export type CartLifecycleClient = { carts: CartsPort }

/** Adds the checkout read needed by {@link resolvePayingCart}. */
export type CartPayingClient = CartLifecycleClient & { checkouts: { get(id: string): Promise<CheckoutResult | null> } }

// --- Vocabulary (OPS contract; exported so a store reads it instead of redefining it) ------------------------------

/** Attempts the bank can still approve: a new cart now would be a second charge. */
export const OPEN_ATTEMPT_STATUSES: ReadonlySet<string> = new Set(['processing', 'unconfirmed', 'requires_action', 'pending', 'review'])
/** Attempts resolved without a charge because the bank or provider rejected them (not cancelled, not expired). */
export const DECLINED_ATTEMPT_STATUSES: ReadonlySet<string> = new Set(['failed', 'rejected', 'declined'])
/** Checkout statuses that mean the buyer paid. */
export const PAID_CHECKOUT_STATUSES: ReadonlySet<string> = new Set(['paid', 'converted'])
/** `close_reason` OPS gives a checkout the buyer cancelled. */
export const BUYER_CANCELLED = 'buyer_cancelled'
/** `StorefrontError.code` when the purchase was paid after all (a late approval of the replaced checkout was honoured). */
export const ALREADY_PAID_CODE = 'already_paid'

// --- Detecting the rejection -------------------------------------------------------------------------------------

/**
 * Text OPS uses when it refuses a write on a cart that is already an order. Also covers "checkout in progress": after a
 * failed charge (e.g. 3DS) the cart already has its checkout and OPS will not edit it; it is the same situation. Pass
 * your own pattern to the functions below to support other server wording or languages.
 */
export const CONVERTED_CART_PATTERN = /convirti[óo]|converted|crea uno nuevo|create a new|checkout en curso|checkout in progress/i

/** Does an OPS error text say the cart is already an order? */
export function isConvertedCartMessage(message: unknown, pattern: RegExp = CONVERTED_CART_PATTERN): boolean {
  return pattern.test(String(message ?? ''))
}

/** Is it a 422/409 with that text? (the shape of `StorefrontError`). */
export function isConvertedRejection(err: { status?: number; message?: string } | null | undefined, pattern: RegExp = CONVERTED_CART_PATTERN): boolean {
  return Boolean(err) && (err!.status === 422 || err!.status === 409) && isConvertedCartMessage(err!.message, pattern)
}

/** Is `err` a `StorefrontError` refusing a write because the cart is already an order? */
export function isConvertedCartError(err: unknown, pattern: RegExp = CONVERTED_CART_PATTERN): boolean {
  return isStorefrontError(err) && isConvertedRejection(err, pattern)
}

/** `status` other than `active` = the cart is already an order (SDK contract). */
export function isConvertedCart(cart: Pick<Cart, 'status'> | null | undefined): boolean {
  return Boolean(cart?.status && cart.status !== 'active')
}

// --- Fate --------------------------------------------------------------------------------------------------------

/**
 * - `active`: not converted.
 * - `ordered`: paid; it is an order. Never copied (the buyer would buy twice).
 * - `paying`: an open attempt (3DS challenge, lost response, review): THAT payment is resumed, never another cart.
 * - `resumable`: pending checkout with no open attempt: the pay step resumes it.
 * - `closed`: ended without a charge (failed, cancelled, expired): can be reopened with the same items.
 * - `unknown`: OPS did not say how it ended: never copied blindly.
 */
export type CartFate = 'active' | 'ordered' | 'paying' | 'resumable' | 'closed' | 'unknown'

type CheckoutShape = Partial<Pick<CartCheckoutState, 'id' | 'status' | 'close_reason' | 'pay_blocked_until' | 'refund_status'>> & {
  attempt?: { status?: string; live_until?: string | null } | null
}

/** Any cart-like with the (optional) checkout OPS puts on a converted cart. */
export type CartLike = Pick<Cart, 'status'> & { checkout?: CheckoutShape | null }

/** Lowercased attempt status of a converted cart (`''` when none). */
function attemptOf(cart: { checkout?: CheckoutShape | null } | null | undefined): string {
  return String(cart?.checkout?.attempt?.status ?? '').toLowerCase()
}

export function cartFate(cart: CartLike | null | undefined): CartFate {
  if (!cart) return 'unknown'
  if (!isConvertedCart(cart)) return 'active'
  const co = cart.checkout
  if (!co?.status) return 'unknown'
  const attempt = attemptOf(cart)
  if (co.status === 'paid' || attempt === 'paid') return 'ordered'
  // The buyer cancelled the checkout: closed even if the provider would not void the attempt (orphan). OPS watches it and
  // a late charge is flagged for refund; it never opens another order.
  if (co.status !== 'pending' && co.close_reason === BUYER_CANCELLED) return 'closed'
  if (OPEN_ATTEMPT_STATUSES.has(attempt)) return 'paying'
  if (co.status === 'pending') return 'resumable'
  return 'closed'
}

/** The last attempt of the converted cart was rejected by the bank or provider: no order, no charge (not cancelled/expired). */
export function wasPaymentDeclined(cart: { checkout?: CheckoutShape | null } | null | undefined): boolean {
  return DECLINED_ATTEMPT_STATUSES.has(attemptOf(cart))
}

// --- Carrying the buyer's data over ------------------------------------------------------------------------------

function reopenLines(old: Cart | null | undefined): { variant_id: string; quantity: number }[] {
  return (old?.lines ?? []).filter((l) => l.merchandise?.id && l.quantity > 0).map((l) => ({ variant_id: l.merchandise.id, quantity: l.quantity }))
}

/**
 * What the buyer already captured in the old cart (contact, address, pickup point, codes) moves to the new one. Best
 * effort: each step fails on its own and never breaks the reopening. The shipping `rate_id` is not copied: it belongs to
 * the old cart; with the address saved, the pay step quotes again by itself.
 */
export async function carryOverCart(sf: CartLifecycleClient, old: Cart | null | undefined, freshId: string): Promise<void> {
  if (!old) return
  const c = sf.carts
  const attempt = async (step: (() => Promise<unknown>) | null) => {
    if (!step) return
    try {
      await step()
    } catch {
      /* that piece could not be carried: the buyer captures it again */
    }
  }
  const buyer = { ...(old.buyer?.email ? { email: old.buyer.email } : {}), ...(old.buyer?.phone ? { phone: old.buyer.phone } : {}) }
  await attempt(c.setBuyer && Object.keys(buyer).length ? () => c.setBuyer!(freshId, buyer) : null)
  const a = old.shipping_address
  if (c.setShippingAddress && a?.address1 && a.city && a.zip && a.country_code) {
    const { id: _id, ...address } = a
    await attempt(() => c.setShippingAddress!(freshId, address as AddressInput))
  }
  const d = old.delivery
  await attempt(c.setDelivery && d?.method === 'pickup' && d.branch_id ? () => c.setDelivery!(freshId, { method: 'pickup', branch_id: d.branch_id! }) : null)
  const codes = (old.discount_codes ?? []).map((x) => x.code).filter(Boolean)
  await attempt(c.setDiscountCodes && codes.length ? () => c.setDiscountCodes!(freshId, codes) : null)
}

// --- A converted cart the session still points at ----------------------------------------------------------------

/** Refund state of the old attempt as the buyer should be told: exactly `checkoutNotice().refund` (reused, not redefined). */
export type RefundNotice = CheckoutNotice['refund']

/**
 * What the storefront must do. It carries data only; the store turns it into a redirect/cookie/notice.
 * - `continue`: nothing to do; carry on as before (a payment in progress is resumed at the pay step: reopening there would
 *   open a second charge).
 * - `reopened`: a new cart with the same items and the captured data. Set its cookie to `cart.id`. `reason` is `declined`
 *   when the bank/provider rejected the last attempt, `new` otherwise (cancelled, expired, pending). `refund` is the state
 *   of the old attempt's refund, only if OPS reported one.
 * - `left`: no cart; drop the session's cart. `ordered`: a real, paid order. `unknown`: OPS did not say (or no new cart
 *   could be made); do not claim an order.
 */
export type ConvertedCartOutcome =
  | { kind: 'continue' }
  | { kind: 'reopened'; cart: Cart; reason: 'new' | 'declined'; refund: RefundNotice }
  | { kind: 'left'; reason: 'ordered' | 'unknown' }

export type HandleConvertedCartOptions = {
  knownCart?: Cart | null
  /** OPS already refused a write with "create a new one" (no pending checkout to resume, except an open attempt, which is still respected). */
  rejected: boolean
  /** Force the declined notice (a verification with OPS saw the rejection); by default it is read from the cart itself. */
  paymentFailed?: boolean
  /**
   * The new cart REPLACES this checkout (the buyer cancelled it with an attempt the provider did not void): OPS blocks
   * paying the new one while the old is alive (one live charge per purchase). Default: derived from `buyer_cancelled`.
   * Older servers ignore the field.
   */
  replacesCheckoutId?: string
}

/** Decides what to do with a session cart that is already an order. See {@link ConvertedCartOutcome}. */
export async function handleConvertedCart(sf: CartLifecycleClient, oldCartId: string, opts: HandleConvertedCartOptions): Promise<ConvertedCartOutcome> {
  let old: Cart | null | undefined = opts.knownCart
  if (!old) old = await sf.carts.get(oldCartId).catch(() => null)
  const fate = cartFate(old)
  if (fate === 'paying' || fate === 'active') return { kind: 'continue' }
  if ((fate === 'resumable' || fate === 'unknown') && !opts.rejected) return { kind: 'continue' }
  if (fate === 'closed' || fate === 'resumable') {
    // A checkout the buyer cancelled is ALWAYS replaced linked (from "cancel" or a later reload): OPS then does not let
    // the new cart be paid while the old attempt lives. Only with `buyer_cancelled`: a server without that feature never
    // reports it and does not get a field it does not know.
    const co = old?.checkout
    const replaces = opts.replacesCheckoutId ?? (co?.close_reason === BUYER_CANCELLED && co.id ? co.id : undefined)
    const declined = opts.paymentFailed ?? wasPaymentDeclined(old)
    return reopenCart(sf, old, declined ? 'declined' : 'new', replaces)
  }
  // `ordered`: a real order. `unknown` after the rejection: not known, so no claim of an order.
  return { kind: 'left', reason: fate === 'ordered' ? 'ordered' : 'unknown' }
}

/** Opens a new cart with the old one's items (closed without a charge). Never retries without `replaces_checkout_id`: an unlinked cart could be charged while the old attempt lives (two charges). */
async function reopenCart(sf: CartLifecycleClient, old: Cart | null | undefined, reason: 'new' | 'declined', replacesCheckoutId?: string): Promise<ConvertedCartOutcome> {
  const lines = reopenLines(old)
  if (lines.length) {
    try {
      const fresh = await sf.carts.create(replacesCheckoutId ? { lines, replaces_checkout_id: replacesCheckoutId } : { lines })
      await carryOverCart(sf, old, fresh.id)
      return { kind: 'reopened', cart: fresh, reason, refund: checkoutNotice(old?.checkout).refund }
    } catch (err) {
      // Paid after all (OPS honoured the replaced checkout's payment): never a cart to charge it again.
      if (isStorefrontError(err) && err.code === ALREADY_PAID_CODE) return { kind: 'left', reason: 'ordered' }
      // No new cart: falls to the empty cart.
    }
  }
  return { kind: 'left', reason: 'unknown' }
}

// --- A payment still open ----------------------------------------------------------------------------------------

/** What the "you have a payment to confirm" panel needs. */
export type PayingCartState = {
  checkoutId: string
  attempt: string
  checkoutStatus: string
  total: Cart['cost']['total']
  lines: Cart['lines']
  cost: Cart['cost']
  delivery: Cart['delivery'] | null
  /** `https` voucher URL of the open attempt, when it is an offline voucher. */
  voucherUrl: string | null
  /** OPS answered the verification read (`false`: shown from the cart alone). */
  verified: boolean
  /** No new payment can start until then (RFC 3339), when OPS said. */
  payBlockedUntil: string | null
  refund: RefundNotice
}

/**
 * - `none`: not a cart with an open payment; carry on as before.
 * - `paid`: the payment was approved (OPS verification or the cart already says so). `found` is the checkout when the
 *   verification answered (take the buyer to the thank-you page with it); `null` when only the cart says it: drop the cart.
 * - `pending`: still open; show the panel. Never creates a cart or a charge.
 * - `resolved`: the attempt resolved without a charge; follow the {@link ConvertedCartOutcome}.
 */
export type PayingResolution =
  | { kind: 'none' }
  | { kind: 'paid'; found: CheckoutResult | null; cart: Cart }
  | { kind: 'pending'; state: PayingCartState }
  | { kind: 'resolved'; outcome: ConvertedCartOutcome }

/**
 * Session cart converted into an order with an OPEN payment attempt (`cartFate` = `paying`). First asks OPS for the
 * checkout (that read reconciles with the provider, throttled by OPS), then rereads the cart and decides. Never creates a
 * cart or a charge while the attempt is open: that would be the second charge.
 */
export async function resolvePayingCart(sf: CartPayingClient, cartId: string, cart: Cart | null | undefined): Promise<PayingResolution> {
  const co = cart?.checkout
  if (!cart || cartFate(cart) !== 'paying' || !co?.id) return { kind: 'none' }
  const found = await sf.checkouts.get(co.id).then(
    (r) => r,
    () => undefined,
  )
  const fresh = (found !== undefined ? await sf.carts.get(cartId).catch(() => null) : null) ?? cart
  const fate = cartFate(fresh)
  const paidNow = Boolean(found && PAID_CHECKOUT_STATUSES.has(String(found.checkout?.status ?? '').toLowerCase())) || fate === 'ordered'
  if (paidNow) return { kind: 'paid', found: found ?? null, cart: fresh }
  if (fate !== 'paying') {
    const paymentFailed = DECLINED_ATTEMPT_STATUSES.has(attemptOf(fresh)) || String(found?.payment?.status ?? '').toLowerCase() === 'failed'
    return { kind: 'resolved', outcome: await handleConvertedCart(sf, cartId, { knownCart: fresh, rejected: true, paymentFailed }) }
  }
  const state = fresh.checkout
  const voucher = found?.payment?.action?.type === 'voucher' ? found.payment.action.voucher?.voucher_url : null
  return {
    kind: 'pending',
    state: {
      checkoutId: co.id,
      attempt: state?.attempt?.status ?? '',
      checkoutStatus: String(found?.checkout?.status ?? state?.status ?? ''),
      total: found?.checkout?.total ?? fresh.cost.total,
      lines: fresh.lines,
      cost: fresh.cost,
      delivery: fresh.delivery ?? null,
      voucherUrl: safeHttpsUrl(voucher),
      verified: Boolean(found),
      payBlockedUntil: state?.pay_blocked_until ?? state?.attempt?.live_until ?? null,
      refund: checkoutNotice(found?.checkout ?? state).refund,
    },
  }
}

// --- A cart mutation that hit a converted cart --------------------------------------------------------------------

export type CartChange = { kind: 'add'; line: { variant_id: string; quantity: number } } | { kind: 'edit'; lineId: string; quantity: number }

/**
 * - `paying`: a payment is waiting. No cart or charge is opened; payment continues at the pay step.
 * - `cart`: a new cart (set its cookie). `error` when the requested change was not viable and the cart was reopened as it
 *   was (`reopened`) or holds only the added piece.
 * - `left`: no cart (drop it): the order was paid (`ordered`), OPS did not say (`unknown`), or nothing is left (`empty`).
 */
export type ConvertedRecovery =
  | { kind: 'paying' }
  | { kind: 'cart'; cart: Cart; error?: Error; reopened: boolean }
  | { kind: 'left'; reason: 'ordered' | 'unknown' | 'empty'; error?: Error }

/**
 * What to do with a single-line mutation on a converted cart. Never copies items from a paid order or an open payment.
 * - `add`: a new cart with ONLY the added piece (nothing carried from the old order).
 * - `edit` on an order closed without a charge (`closed`/`resumable`): a new cart with the same items and the change
 *   applied; if OPS refuses the change (e.g. no stock) it reopens without it and returns the error.
 */
export async function recoverConvertedCart(sf: CartLifecycleClient, oldCartId: string, change: CartChange): Promise<ConvertedRecovery> {
  const old = await sf.carts.get(oldCartId).catch(() => null)
  const fate = cartFate(old)
  if (fate === 'paying') return { kind: 'paying' }
  if (change.kind === 'add') return { kind: 'cart', cart: await sf.carts.create({ lines: [change.line] }), reopened: false }
  if (fate === 'ordered') return { kind: 'left', reason: 'ordered' }
  if (fate !== 'closed' && fate !== 'resumable') return { kind: 'left', reason: 'unknown' }

  const same = (old?.lines ?? []).filter((l) => l.merchandise?.id && l.quantity > 0).map((l) => ({ id: l.id, variant_id: l.merchandise.id, quantity: l.quantity }))
  if (!same.some((l) => l.id === change.lineId)) return { kind: 'left', reason: 'empty' }
  const edited = same.map((l) => (l.id === change.lineId ? { ...l, quantity: change.quantity } : l)).filter((l) => l.quantity > 0)
  const strip = (ls: typeof same) => ls.map(({ variant_id, quantity }) => ({ variant_id, quantity }))
  if (edited.length === 0) return { kind: 'left', reason: 'empty' }
  try {
    return { kind: 'cart', cart: await sf.carts.create({ lines: strip(edited) }), reopened: true }
  } catch (err) {
    if (!isStorefrontError(err) || err.status >= 500) throw err
    // The change is not viable (no stock...): reopened as it was, with the error to show.
    try {
      return { kind: 'cart', cart: await sf.carts.create({ lines: strip(same) }), error: err, reopened: true }
    } catch {
      return { kind: 'left', reason: 'unknown', error: err }
    }
  }
}

/**
 * - `reopened`: a new cart; `lineMap` maps old line ids to new ones (matched by item) to retry `update`/`remove`.
 * - `paying`: an open payment attempt: NOT reopened (second charge); resume at the pay step.
 * - `ordered`: already a paid order.
 */
export type EditableCart = { kind: 'reopened'; cartId: string; lineMap: Record<string, string> } | { kind: 'paying' } | { kind: 'ordered' }

/**
 * For the cart-page actions (add, change quantity, remove, coupon): when OPS refused the write because the cart is
 * already an order, returns an editable cart if the order ended without a charge. Unlike {@link recoverConvertedCart}
 * it does not apply the change: the caller retries it on the new cart using `lineMap`. With `unknown` fate the new cart is
 * empty (nothing is copied blindly).
 */
export async function reopenForEdit(sf: CartLifecycleClient, oldCartId: string): Promise<EditableCart> {
  const old = await sf.carts.get(oldCartId).catch(() => null)
  const fate = cartFate(old)
  if (fate === 'paying') return { kind: 'paying' }
  if (fate === 'ordered') return { kind: 'ordered' }
  const fresh = await sf.carts.create({ lines: fate === 'unknown' ? [] : reopenLines(old) })
  if (fate !== 'unknown') await carryOverCart(sf, old, fresh.id)
  const lineMap: Record<string, string> = {}
  for (const o of old?.lines ?? []) {
    const n = fresh.lines.find((l) => l.merchandise?.id && l.merchandise.id === o.merchandise?.id)
    if (n) lineMap[o.id] = n.id
  }
  return { kind: 'reopened', cartId: fresh.id, lineMap }
}
