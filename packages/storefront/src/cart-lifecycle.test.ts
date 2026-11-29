import { describe, expect, it, vi } from 'vitest'

// Parity with the stores' own stale-cart tests (Gods 7, Protek 12, 7L 15 cases): they were rewritten as the tables below
// instead of being run as-is. cartFate table = decision cases of the three; `describe` blocks name the store whose
// behaviour they pin (Gods: refund + replaces_checkout_id; Protek/7L: declined vs new, paid vs unknown, reopenForEdit).
// Store-text checks (the "/pagar" notice copy) stay in each store: this module carries no copy.
import {
  cartFate,
  carryOverCart,
  handleConvertedCart,
  isConvertedCart,
  isConvertedCartError,
  isConvertedCartMessage,
  isConvertedRejection,
  recoverConvertedCart,
  reopenForEdit,
  resolvePayingCart,
  wasPaymentDeclined,
  type CartFate,
  type ConvertedCartOutcome,
} from './cart-lifecycle.js'
import { StorefrontError } from './errors.js'
import type { Cart, CheckoutResult } from './types.js'

const addr = { id: 'a1', first_name: 'Ana', last_name: 'Pérez', company: null, address1: 'Calle 1 #2', address2: null, city: 'CDMX', province: 'CDMX', zip: '06600', country_code: 'MX', phone: '5512345678', neighborhood: 'Juárez' }

const cart = (over: Record<string, unknown> = {}) =>
  ({
    id: 'old',
    status: 'converted',
    checkout: { id: 'co1', status: 'failed', attempt: { status: 'failed' } },
    lines: [{ id: 'l1', quantity: 2, merchandise: { id: 'v1' } }],
    buyer: { email: 'ana@example.com', phone: '5512345678', customer_id: null },
    shipping_address: addr,
    delivery: { method: 'shipping', rate_id: 'rate-viejo', branch_id: null },
    discount_codes: [{ code: 'BIENVENIDO', applicable: true }],
    cost: { total: { amount: '100', currency_code: 'MXN' } },
    ...over,
  }) as unknown as Cart

// Order that ended without a charge (card rejected) with everything the buyer had captured.
const closed = cart()
const withAttempt = (attempt: string, checkout = 'pending', extra: Record<string, unknown> = {}) => cart({ checkout: { id: 'co1', status: checkout, attempt: { status: attempt }, ...extra } })
const noAttempt = (checkout: string, extra: Record<string, unknown> = {}) => cart({ checkout: { id: 'co1', status: checkout, ...extra } })

function fakeSf(over: Record<string, unknown> = {}) {
  const carts = {
    get: vi.fn(async () => closed),
    create: vi.fn(async (_input: unknown) => ({ id: 'nuevo', lines: [{ id: 'n1', quantity: 2, merchandise: { id: 'v1' } }] }) as unknown as Cart),
    setBuyer: vi.fn(async () => ({}) as Cart),
    setShippingAddress: vi.fn(async (_id: string, _address: unknown) => ({}) as Cart),
    setDelivery: vi.fn(async () => ({}) as Cart),
    setDiscountCodes: vi.fn(async () => ({}) as Cart),
    ...over,
  }
  return { carts }
}

const storeErr = (status: number, code: string, message = 'x') => new StorefrontError({ status, code: code as never, message })

/** What each store did with an outcome (the stores keep this mapping: it is redirect/cookie/notice, not lifecycle). */
const gods = (o: ConvertedCartOutcome) => {
  if (o.kind === 'continue') return null
  if (o.kind === 'left') return '/carrito?carrito=convertido'
  return `/pagar?carrito=nuevo${o.refund ? `&reembolso=${o.refund}` : ''}`
}
const protek = (o: ConvertedCartOutcome) => {
  if (o.kind === 'continue') return null
  if (o.kind === 'left') return `/carrito?carrito=${o.reason === 'ordered' ? 'convertido' : 'anterior'}`
  return `/pagar?carrito=${o.reason === 'declined' ? 'rechazado' : 'nuevo'}`
}

describe('cartFate (table)', () => {
  const rows: [string, Cart | null | undefined, CartFate][] = [
    ['no cart', null, 'unknown'],
    ['active cart', cart({ status: 'active' }), 'active'],
    ['status missing = active', cart({ status: undefined }), 'active'],
    ['converted without checkout', cart({ checkout: null }), 'unknown'],
    ['checkout without status', cart({ checkout: { id: 'c' } }), 'unknown'],
    ['checkout paid', noAttempt('paid'), 'ordered'],
    ['attempt paid, checkout pending', withAttempt('paid'), 'ordered'],
    ['attempt processing', withAttempt('processing'), 'paying'],
    ['attempt unconfirmed', withAttempt('unconfirmed'), 'paying'],
    ['attempt requires_action', withAttempt('requires_action'), 'paying'],
    ['attempt pending', withAttempt('pending'), 'paying'],
    ['attempt review', withAttempt('review'), 'paying'],
    ['checkout pending, no attempt', noAttempt('pending'), 'resumable'],
    ['checkout pending, failed attempt', withAttempt('failed'), 'resumable'],
    ['checkout failed', withAttempt('failed', 'failed'), 'closed'],
    ['checkout cancelled', withAttempt('cancelled', 'cancelled'), 'closed'],
    ['checkout expired', noAttempt('expired'), 'closed'],
    ['buyer cancelled, orphan attempt still open (Gods)', withAttempt('processing', 'cancelled', { close_reason: 'buyer_cancelled' }), 'closed'],
    ['buyer_cancelled on a pending checkout is not closed', withAttempt('processing', 'pending', { close_reason: 'buyer_cancelled' }), 'paying'],
    ['attempt status is case-insensitive', withAttempt('PROCESSING'), 'paying'],
  ]
  it.each(rows)('%s', (_name, c, fate) => {
    expect(cartFate(c)).toBe(fate)
  })

  it('isConvertedCart', () => {
    expect(isConvertedCart(null)).toBe(false)
    expect(isConvertedCart({ status: 'active' })).toBe(false)
    expect(isConvertedCart({ status: 'converted' })).toBe(true)
  })

  it.each([
    ['failed', true],
    ['rejected', true],
    ['declined', true],
    ['FAILED', true],
    ['cancelled', false],
    ['expired', false],
    ['paid', false],
  ])('wasPaymentDeclined(%s) = %s', (attempt, want) => {
    expect(wasPaymentDeclined(withAttempt(attempt))).toBe(want)
  })
  it('wasPaymentDeclined tolerates null', () => {
    expect(wasPaymentDeclined(null)).toBe(false)
    expect(wasPaymentDeclined({})).toBe(false)
  })
})

describe('detecting the converted-cart rejection', () => {
  it.each([
    ['el carrito ya se convirtió en pedido; crea uno nuevo', true],
    ['Cart was converted', true],
    ['Please create a new cart', true],
    ['checkout en curso', true],
    ['Checkout in progress', true],
    ['sin existencias', false],
    ['', false],
  ])('message %j = %s', (msg, want) => {
    expect(isConvertedCartMessage(msg)).toBe(want)
  })

  it('needs a 422/409 and the text', () => {
    expect(isConvertedRejection({ status: 422, message: 'crea uno nuevo' })).toBe(true)
    expect(isConvertedRejection({ status: 409, message: 'converted' })).toBe(true)
    expect(isConvertedRejection({ status: 500, message: 'converted' })).toBe(false)
    expect(isConvertedRejection({ status: 422, message: 'sin existencias' })).toBe(false)
    expect(isConvertedRejection(null)).toBe(false)
  })

  it('isConvertedCartError only for StorefrontError', () => {
    expect(isConvertedCartError(storeErr(422, 'validation', 'crea uno nuevo'))).toBe(true)
    expect(isConvertedCartError({ status: 422, message: 'crea uno nuevo' })).toBe(false)
    expect(isConvertedCartError(new Error('crea uno nuevo'))).toBe(false)
  })

  it('accepts another pattern (other server wording or language)', () => {
    const p = /panier converti/i
    expect(isConvertedCartMessage('Panier converti en commande', p)).toBe(true)
    expect(isConvertedCartMessage('crea uno nuevo', p)).toBe(false)
    expect(isConvertedRejection({ status: 409, message: 'panier converti' }, p)).toBe(true)
    expect(isConvertedCartError(storeErr(409, 'conflict', 'panier converti'), p)).toBe(true)
  })
})

describe('carryOverCart: the reopened cart keeps what was captured', () => {
  it('moves contact, address (without the stored id) and codes; the old rate does not', async () => {
    const sf = fakeSf()
    await carryOverCart(sf, closed, 'nuevo')
    expect(sf.carts.setBuyer).toHaveBeenCalledWith('nuevo', { email: 'ana@example.com', phone: '5512345678' })
    const sent = sf.carts.setShippingAddress.mock.calls[0]![1] as Record<string, unknown>
    expect(sent).toMatchObject({ address1: 'Calle 1 #2', zip: '06600', city: 'CDMX', country_code: 'MX', neighborhood: 'Juárez' })
    expect(sent).not.toHaveProperty('id')
    expect(sf.carts.setDiscountCodes).toHaveBeenCalledWith('nuevo', ['BIENVENIDO'])
    expect(sf.carts.setDelivery).not.toHaveBeenCalled()
  })

  it('a pickup point is kept (it does not depend on the cart)', async () => {
    const sf = fakeSf()
    await carryOverCart(sf, cart({ delivery: { method: 'pickup', rate_id: null, branch_id: 'b9' } }), 'nuevo')
    expect(sf.carts.setDelivery).toHaveBeenCalledWith('nuevo', { method: 'pickup', branch_id: 'b9' })
  })

  it('a step that fails does not stop the others nor break the reopening', async () => {
    const sf = fakeSf({ setBuyer: vi.fn(async () => Promise.reject(new Error('422'))) })
    await expect(carryOverCart(sf, closed, 'nuevo')).resolves.toBeUndefined()
    expect(sf.carts.setShippingAddress).toHaveBeenCalled()
    expect(sf.carts.setDiscountCodes).toHaveBeenCalled()
  })

  it('an incomplete address is not sent', async () => {
    const sf = fakeSf()
    await carryOverCart(sf, cart({ shipping_address: { ...addr, zip: '' } }), 'nuevo')
    expect(sf.carts.setShippingAddress).not.toHaveBeenCalled()
  })

  it('only the buyer fields OPS has are sent; nothing to send sends nothing', async () => {
    const sf = fakeSf()
    await carryOverCart(sf, cart({ buyer: { email: null, phone: '5512345678' }, discount_codes: [], shipping_address: null }), 'nuevo')
    expect(sf.carts.setBuyer).toHaveBeenCalledWith('nuevo', { phone: '5512345678' })
    expect(sf.carts.setDiscountCodes).not.toHaveBeenCalled()
    const none = fakeSf()
    await carryOverCart(none, cart({ buyer: { email: null, phone: null } }), 'nuevo')
    expect(none.carts.setBuyer).not.toHaveBeenCalled()
  })

  it('a port without optional setters just skips them; a missing old cart does nothing', async () => {
    const carts = { get: vi.fn(), create: vi.fn() }
    await expect(carryOverCart({ carts }, closed, 'nuevo')).resolves.toBeUndefined()
    await carryOverCart(fakeSf(), null, 'nuevo')
  })
})

describe('handleConvertedCart', () => {
  it('reopens with the items and the address (Gods/Protek/7Leguas common case)', async () => {
    const sf = fakeSf()
    const out = await handleConvertedCart(sf, 'old', { knownCart: closed, rejected: true })
    expect(sf.carts.create).toHaveBeenCalledWith({ lines: [{ variant_id: 'v1', quantity: 2 }] })
    expect(sf.carts.setShippingAddress).toHaveBeenCalledWith('nuevo', expect.objectContaining({ zip: '06600' }))
    expect(out).toMatchObject({ kind: 'reopened', reason: 'declined', refund: null })
    expect(out.kind === 'reopened' && out.cart.id).toBe('nuevo')
  })

  it('reads the cart when the caller does not know it; a failed read is unknown', async () => {
    const sf = fakeSf()
    await handleConvertedCart(sf, 'old', { rejected: true })
    expect(sf.carts.get).toHaveBeenCalledWith('old')
    const down = fakeSf({ get: vi.fn(async () => Promise.reject(new Error('down'))) })
    expect(await handleConvertedCart(down, 'old', { rejected: true })).toEqual({ kind: 'left', reason: 'unknown' })
    expect(await handleConvertedCart(down, 'old', { rejected: false })).toEqual({ kind: 'continue' })
  })

  it('a paid order is never copied', async () => {
    const sf = fakeSf()
    const out = await handleConvertedCart(sf, 'old', { knownCart: withAttempt('paid', 'paid'), rejected: true })
    expect(sf.carts.create).not.toHaveBeenCalled()
    expect(out).toEqual({ kind: 'left', reason: 'ordered' })
  })

  // rows: [name, cart, rejected, expected kind/reason]
  const decisions: [string, Cart, boolean, string][] = [
    ['active cart: nothing to do', cart({ status: 'active' }), true, 'continue'],
    ['open payment, rejected: resumed, never reopened', withAttempt('processing'), true, 'continue'],
    ['open payment, not rejected', withAttempt('processing'), false, 'continue'],
    ['resumable, not rejected: /pagar resumes it', noAttempt('pending'), false, 'continue'],
    ['resumable, rejected: reopened', noAttempt('pending'), true, 'reopened:new'],
    ['unknown, not rejected: carry on', cart({ checkout: null }), false, 'continue'],
    ['unknown, rejected: left, no order claimed', cart({ checkout: null }), true, 'left:unknown'],
    ['closed, rejected or not: reopened', withAttempt('cancelled', 'cancelled'), false, 'reopened:new'],
    ['closed after a declined attempt: declined', withAttempt('failed', 'failed'), false, 'reopened:declined'],
    ['pending checkout with declined attempt (rejected): declined', withAttempt('declined'), true, 'reopened:declined'],
    ['expired: new', noAttempt('expired'), true, 'reopened:new'],
    ['paid: left ordered', noAttempt('paid'), false, 'left:ordered'],
  ]
  it.each(decisions)('%s', async (_n, c, rejected, want) => {
    const out = await handleConvertedCart(fakeSf(), 'old', { knownCart: c, rejected })
    expect(out.kind === 'continue' ? 'continue' : `${out.kind}:${out.reason}`).toBe(want)
  })

  it('paymentFailed forces the declined notice over what the cart says', async () => {
    const out = await handleConvertedCart(fakeSf(), 'old', { knownCart: withAttempt('cancelled', 'cancelled'), rejected: true, paymentFailed: true })
    expect(out).toMatchObject({ kind: 'reopened', reason: 'declined' })
    const off = await handleConvertedCart(fakeSf(), 'old', { knownCart: closed, rejected: true, paymentFailed: false })
    expect(off).toMatchObject({ kind: 'reopened', reason: 'new' })
  })

  it('cannot create the new cart (OPS down): left unknown, not "ordered"', async () => {
    const sf = fakeSf({ create: vi.fn(async () => Promise.reject(new Error('down'))) })
    expect(await handleConvertedCart(sf, 'old', { knownCart: closed, rejected: true })).toEqual({ kind: 'left', reason: 'unknown' })
  })

  it('no items to copy: left unknown, no create', async () => {
    const sf = fakeSf()
    const out = await handleConvertedCart(sf, 'old', { knownCart: cart({ lines: [{ id: 'l', quantity: 0, merchandise: { id: 'v' } }] }), rejected: true })
    expect(out).toEqual({ kind: 'left', reason: 'unknown' })
    expect(sf.carts.create).not.toHaveBeenCalled()
  })

  describe('refund of the old attempt (Gods)', () => {
    it.each([
      ['refund_pending', 'pending'],
      ['refunded', 'done'],
      ['refund_failed', 'review'],
      ['something_new', null],
    ])('%s -> %s', async (status, want) => {
      const out = await handleConvertedCart(fakeSf(), 'old', { knownCart: cart({ checkout: { id: 'co1', status: 'failed', attempt: { status: 'failed' }, refund_status: status } }), rejected: true })
      expect(out).toMatchObject({ kind: 'reopened', refund: want })
    })
  })

  describe('replaces_checkout_id (Gods)', () => {
    const cancelled = withAttempt('processing', 'cancelled', { close_reason: 'buyer_cancelled' })
    it('a checkout cancelled by the buyer is replaced linked, even without `replacesCheckoutId`', async () => {
      const sf = fakeSf()
      await handleConvertedCart(sf, 'old', { knownCart: cancelled, rejected: false })
      expect(sf.carts.create).toHaveBeenCalledWith({ lines: [{ variant_id: 'v1', quantity: 2 }], replaces_checkout_id: 'co1' })
    })
    it('the caller can name the checkout to replace', async () => {
      const sf = fakeSf()
      await handleConvertedCart(sf, 'old', { knownCart: closed, rejected: true, replacesCheckoutId: 'co9' })
      expect(sf.carts.create).toHaveBeenCalledWith({ lines: [{ variant_id: 'v1', quantity: 2 }], replaces_checkout_id: 'co9' })
    })
    it('without buyer_cancelled the field is never sent (older servers)', async () => {
      const sf = fakeSf()
      await handleConvertedCart(sf, 'old', { knownCart: closed, rejected: true })
      expect(sf.carts.create.mock.calls[0]![0]).not.toHaveProperty('replaces_checkout_id')
    })
    it('already_paid on create: left ordered; never retried without the link', async () => {
      const sf = fakeSf({ create: vi.fn(async () => Promise.reject(storeErr(409, 'already_paid'))) })
      expect(await handleConvertedCart(sf, 'old', { knownCart: cancelled, rejected: true })).toEqual({ kind: 'left', reason: 'ordered' })
      expect(sf.carts.create).toHaveBeenCalledTimes(1)
    })
    it('other create failures with a link do not retry without it either', async () => {
      const sf = fakeSf({ create: vi.fn(async () => Promise.reject(storeErr(422, 'validation'))) })
      expect(await handleConvertedCart(sf, 'old', { knownCart: cancelled, rejected: true })).toEqual({ kind: 'left', reason: 'unknown' })
      expect(sf.carts.create).toHaveBeenCalledTimes(1)
    })
  })

  describe('store adapters reproduce each store', () => {
    const cases: [string, Cart, boolean, string | null, string | null][] = [
      // name, cart, rejected, Gods location, Protek/7Leguas location
      ['rejected card', closed, true, '/pagar?carrito=nuevo', '/pagar?carrito=rechazado'],
      ['cancelled', withAttempt('cancelled', 'cancelled'), true, '/pagar?carrito=nuevo', '/pagar?carrito=nuevo'],
      ['paid', withAttempt('paid', 'paid'), true, '/carrito?carrito=convertido', '/carrito?carrito=convertido'],
      ['OPS did not say', cart({ checkout: null }), true, '/carrito?carrito=convertido', '/carrito?carrito=anterior'],
      ['open payment', withAttempt('processing'), true, null, null],
    ]
    it.each(cases)('%s', async (_n, c, rejected, g, p) => {
      const out = await handleConvertedCart(fakeSf(), 'old', { knownCart: c, rejected })
      expect(gods(out)).toBe(g)
      expect(protek(out)).toBe(p)
    })
    it('Gods adds the refund to the reopened notice', async () => {
      const out = await handleConvertedCart(fakeSf(), 'old', { knownCart: cart({ checkout: { id: 'co1', status: 'failed', attempt: { status: 'failed' }, refund_status: 'refunded' } }), rejected: true })
      expect(gods(out)).toBe('/pagar?carrito=nuevo&reembolso=done')
    })
    it('OPS down: Protek says "anterior", never "convertido"', async () => {
      const sf = fakeSf({ create: vi.fn(async () => Promise.reject(new Error('down'))) })
      expect(protek(await handleConvertedCart(sf, 'old', { knownCart: closed, rejected: true }))).toBe('/carrito?carrito=anterior')
    })
  })
})

describe('resolvePayingCart', () => {
  const paying = cart({ checkout: { id: 'co1', status: 'pending', attempt: { status: 'processing', live_until: '2030-01-01T00:00:00Z' } }, cost: { total: { amount: '100' } }, delivery: { method: 'shipping' } })
  const result = (over: Record<string, unknown> = {}) => ({ checkout: { id: 'co1', status: 'pending', total: { amount: '120' } }, payment: { status: 'pending' }, ...over }) as unknown as CheckoutResult
  const sfWith = (found: unknown, fresh: Cart | null = paying, extra: Record<string, unknown> = {}) => ({
    ...fakeSf({ get: vi.fn(async () => fresh), ...extra }),
    checkouts: { get: vi.fn(async () => found as CheckoutResult | null) },
  })

  it('not a paying cart: none', async () => {
    expect(await resolvePayingCart(sfWith(null), 'old', closed)).toEqual({ kind: 'none' })
    expect(await resolvePayingCart(sfWith(null), 'old', null)).toEqual({ kind: 'none' })
    expect(await resolvePayingCart(sfWith(null), 'old', cart({ checkout: { status: 'pending', attempt: { status: 'processing' } } }))).toEqual({ kind: 'none' })
  })

  it('still open: pending state, no cart is created', async () => {
    const sf = sfWith(result())
    const out = await resolvePayingCart(sf, 'old', paying)
    expect(out.kind).toBe('pending')
    if (out.kind !== 'pending') return
    expect(out.state).toMatchObject({ checkoutId: 'co1', attempt: 'processing', checkoutStatus: 'pending', verified: true, voucherUrl: null, refund: null, payBlockedUntil: '2030-01-01T00:00:00Z' })
    expect(out.state.total).toEqual({ amount: '120' })
    expect(sf.carts.create).not.toHaveBeenCalled()
  })

  it('OPS did not answer the verification: shown from the cart alone', async () => {
    const sf = { ...fakeSf(), checkouts: { get: vi.fn(async () => Promise.reject(new Error('down'))) } }
    const out = await resolvePayingCart(sf, 'old', paying)
    expect(out.kind === 'pending' && out.state.verified).toBe(false)
    expect(out.kind === 'pending' && out.state.total).toEqual({ amount: '100' })
    expect(sf.carts.get).not.toHaveBeenCalled()
  })

  it('a pay_blocked_until on the cart wins over the attempt live_until; refund from the checkout', async () => {
    const cartWith = cart({ checkout: { id: 'co1', status: 'pending', pay_blocked_until: '2031-01-01T00:00:00Z', attempt: { status: 'processing', live_until: '2030-01-01T00:00:00Z' } } })
    const out = await resolvePayingCart(sfWith(result({ checkout: { id: 'co1', status: 'pending', total: { amount: '1' }, refund_status: 'refund_pending' } }), cartWith), 'old', cartWith)
    expect(out.kind === 'pending' && out.state.payBlockedUntil).toBe('2031-01-01T00:00:00Z')
    expect(out.kind === 'pending' && out.state.refund).toBe('pending')
  })

  it.each([
    ['https://pay.example/v', 'https://pay.example/v'],
    ['http://pay.example/v', null],
    ['https://user:pw@pay.example/v', null],
    ['javascript:alert(1)', null],
  ])('voucher %s -> %s', async (url, want) => {
    const found = result({ payment: { status: 'pending', action: { type: 'voucher', voucher: { voucher_url: url } } } })
    const out = await resolvePayingCart(sfWith(found), 'old', paying)
    expect(out.kind === 'pending' && out.state.voucherUrl).toBe(want)
  })

  it('a non-voucher action never yields a URL', async () => {
    const found = result({ payment: { status: 'pending', action: { type: 'redirect', redirect_url: 'https://x.test' } } })
    const out = await resolvePayingCart(sfWith(found), 'old', paying)
    expect(out.kind === 'pending' && out.state.voucherUrl).toBeNull()
  })

  it.each(['paid', 'converted', 'PAID'])('verification says %s: paid with the checkout', async (status) => {
    const found = result({ checkout: { id: 'co1', status, total: { amount: '1' } } })
    const out = await resolvePayingCart(sfWith(found), 'old', paying)
    expect(out).toMatchObject({ kind: 'paid', found })
  })

  it('the cart itself says ordered (webhook arrived): paid without a checkout when the read failed', async () => {
    const sf = { ...fakeSf({ get: vi.fn(async () => withAttempt('paid', 'paid')) }), checkouts: { get: vi.fn(async () => null) } }
    const out = await resolvePayingCart(sf, 'old', paying)
    expect(out).toMatchObject({ kind: 'paid', found: null })
  })

  it('the attempt resolved without a charge: reopened (declined), with the checkout fresh read', async () => {
    const sf = sfWith(result({ payment: { status: 'failed' } }), withAttempt('cancelled', 'failed'))
    const out = await resolvePayingCart(sf, 'old', paying)
    expect(out).toMatchObject({ kind: 'resolved', outcome: { kind: 'reopened', reason: 'declined' } })
    expect(sf.carts.create).toHaveBeenCalledTimes(1)
  })

  it('the attempt was declined per the fresh cart: reopened declined', async () => {
    const out = await resolvePayingCart(sfWith(result(), withAttempt('rejected', 'failed')), 'old', paying)
    expect(out).toMatchObject({ kind: 'resolved', outcome: { kind: 'reopened', reason: 'declined' } })
  })

  it('cancelled/expired: reopened, not declined', async () => {
    const out = await resolvePayingCart(sfWith(result(), withAttempt('expired', 'expired')), 'old', paying)
    expect(out).toMatchObject({ kind: 'resolved', outcome: { kind: 'reopened', reason: 'new' } })
  })

  it('the fresh cart became active again: resolved continue', async () => {
    const out = await resolvePayingCart(sfWith(result(), cart({ status: 'active' })), 'old', paying)
    expect(out).toEqual({ kind: 'resolved', outcome: { kind: 'continue' } })
  })

  it('a failed re-read keeps the cart passed in', async () => {
    const sf = sfWith(result(), null)
    const out = await resolvePayingCart(sf, 'old', paying)
    expect(out.kind).toBe('pending')
  })
})

describe('recoverConvertedCart (Gods)', () => {
  const lines2 = [
    { id: 'l1', quantity: 2, merchandise: { id: 'v1' } },
    { id: 'l2', quantity: 1, merchandise: { id: 'v2' } },
  ]
  const closed2 = cart({ lines: lines2 })
  const sfFor = (old: Cart | null, over: Record<string, unknown> = {}) => fakeSf({ get: vi.fn(async () => old), ...over })

  it('open payment: paying, nothing created, even for an add', async () => {
    const sf = sfFor(withAttempt('processing'))
    expect(await recoverConvertedCart(sf, 'old', { kind: 'add', line: { variant_id: 'v9', quantity: 1 } })).toEqual({ kind: 'paying' })
    expect(sf.carts.create).not.toHaveBeenCalled()
  })

  it.each([
    ['paid order', withAttempt('paid', 'paid')],
    ['unknown', cart({ checkout: null })],
    ['no cart at all', null],
  ])('add on a %s: a new cart with ONLY the added piece', async (_n, old) => {
    const sf = sfFor(old)
    const out = await recoverConvertedCart(sf, 'old', { kind: 'add', line: { variant_id: 'v9', quantity: 3 } })
    expect(sf.carts.create).toHaveBeenCalledWith({ lines: [{ variant_id: 'v9', quantity: 3 }] })
    expect(out).toMatchObject({ kind: 'cart', reopened: false })
  })

  it('edit on a paid order: left ordered, nothing copied', async () => {
    const sf = sfFor(withAttempt('paid', 'paid'))
    expect(await recoverConvertedCart(sf, 'old', { kind: 'edit', lineId: 'l1', quantity: 1 })).toEqual({ kind: 'left', reason: 'ordered' })
    expect(sf.carts.create).not.toHaveBeenCalled()
  })

  it('edit when OPS did not say: left unknown', async () => {
    expect(await recoverConvertedCart(sfFor(cart({ checkout: null })), 'old', { kind: 'edit', lineId: 'l1', quantity: 1 })).toEqual({ kind: 'left', reason: 'unknown' })
  })

  it('edit on a closed order: same items with the change applied, ids stripped', async () => {
    const sf = sfFor(closed2)
    const out = await recoverConvertedCart(sf, 'old', { kind: 'edit', lineId: 'l1', quantity: 5 })
    expect(sf.carts.create).toHaveBeenCalledWith({ lines: [{ variant_id: 'v1', quantity: 5 }, { variant_id: 'v2', quantity: 1 }] })
    expect(out).toMatchObject({ kind: 'cart', reopened: true })
  })

  it('edit on a resumable order reopens too; quantity 0 removes the line', async () => {
    const sf = sfFor(cart({ lines: lines2, checkout: { id: 'co1', status: 'pending' } }))
    await recoverConvertedCart(sf, 'old', { kind: 'edit', lineId: 'l2', quantity: 0 })
    expect(sf.carts.create).toHaveBeenCalledWith({ lines: [{ variant_id: 'v1', quantity: 2 }] })
  })

  it('removing the only line: left empty; unknown line: left empty', async () => {
    const one = sfFor(closed)
    expect(await recoverConvertedCart(one, 'old', { kind: 'edit', lineId: 'l1', quantity: 0 })).toEqual({ kind: 'left', reason: 'empty' })
    expect(await recoverConvertedCart(sfFor(closed2), 'old', { kind: 'edit', lineId: 'zzz', quantity: 1 })).toEqual({ kind: 'left', reason: 'empty' })
  })

  it('OPS refuses the change (no stock): reopened as it was, with the error', async () => {
    const stock = storeErr(422, 'insufficient_stock')
    const create = vi.fn().mockRejectedValueOnce(stock).mockResolvedValueOnce({ id: 'nuevo' } as Cart)
    const sf = sfFor(closed2, { create })
    const out = await recoverConvertedCart(sf, 'old', { kind: 'edit', lineId: 'l1', quantity: 99 })
    expect(out).toMatchObject({ kind: 'cart', reopened: true, error: stock })
    expect(create).toHaveBeenLastCalledWith({ lines: [{ variant_id: 'v1', quantity: 2 }, { variant_id: 'v2', quantity: 1 }] })
  })

  it('even the plain reopening fails: left unknown with the error', async () => {
    const stock = storeErr(422, 'insufficient_stock')
    const create = vi.fn().mockRejectedValueOnce(stock).mockRejectedValueOnce(new Error('down'))
    const out = await recoverConvertedCart(sfFor(closed2, { create }), 'old', { kind: 'edit', lineId: 'l1', quantity: 99 })
    expect(out).toEqual({ kind: 'left', reason: 'unknown', error: stock })
  })

  it('a 5xx or a non-OPS error is thrown, not hidden', async () => {
    await expect(recoverConvertedCart(sfFor(closed2, { create: vi.fn(async () => Promise.reject(storeErr(503, 'server_error'))) }), 'old', { kind: 'edit', lineId: 'l1', quantity: 2 })).rejects.toThrow()
    await expect(recoverConvertedCart(sfFor(closed2, { create: vi.fn(async () => Promise.reject(new Error('boom'))) }), 'old', { kind: 'edit', lineId: 'l1', quantity: 2 })).rejects.toThrow('boom')
  })
})

describe('reopenForEdit (7Leguas)', () => {
  it('order without a charge: a new cart with the same items and a line map', async () => {
    const sf = fakeSf()
    const out = await reopenForEdit(sf, 'old')
    expect(out).toEqual({ kind: 'reopened', cartId: 'nuevo', lineMap: { l1: 'n1' } })
    expect(sf.carts.create).toHaveBeenCalledWith({ lines: [{ variant_id: 'v1', quantity: 2 }] })
    expect(sf.carts.setShippingAddress).toHaveBeenCalled()
  })

  it('open payment: not reopened (a second charge)', async () => {
    const sf = fakeSf({ get: vi.fn(async () => withAttempt('processing')) })
    expect(await reopenForEdit(sf, 'old')).toEqual({ kind: 'paying' })
    expect(sf.carts.create).not.toHaveBeenCalled()
  })

  it('paid order: never copied', async () => {
    const sf = fakeSf({ get: vi.fn(async () => withAttempt('paid', 'paid')) })
    expect(await reopenForEdit(sf, 'old')).toEqual({ kind: 'ordered' })
    expect(sf.carts.create).not.toHaveBeenCalled()
  })

  it('OPS did not say: an empty cart, nothing carried over, empty line map', async () => {
    const sf = fakeSf({ get: vi.fn(async () => cart({ checkout: null })) })
    const out = await reopenForEdit(sf, 'old')
    expect(sf.carts.create).toHaveBeenCalledWith({ lines: [] })
    expect(sf.carts.setBuyer).not.toHaveBeenCalled()
    expect(out).toMatchObject({ kind: 'reopened', cartId: 'nuevo' })
    expect(out.kind === 'reopened' && out.lineMap).toEqual({ l1: 'n1' })
  })

  it('a missing old cart reads as unknown (empty cart)', async () => {
    const sf = fakeSf({ get: vi.fn(async () => Promise.reject(new Error('down'))) })
    expect(await reopenForEdit(sf, 'old')).toEqual({ kind: 'reopened', cartId: 'nuevo', lineMap: {} })
    expect(sf.carts.create).toHaveBeenCalledWith({ lines: [] })
  })

  it('lines without a match in the new cart are left out of the map', async () => {
    const sf = fakeSf({ create: vi.fn(async () => ({ id: 'nuevo', lines: [] }) as unknown as Cart) })
    expect(await reopenForEdit(sf, 'old')).toEqual({ kind: 'reopened', cartId: 'nuevo', lineMap: {} })
  })
})

describe('purity', () => {
  it('imports only sibling SDK modules (no react, router or node built-ins)', async () => {
    const { readFile } = await import('node:fs/promises')
    const src = await readFile(new URL('./cart-lifecycle.ts', import.meta.url), 'utf8')
    const imports = [...src.matchAll(/^import .* from '([^']+)'/gm)].map((m) => m[1])
    expect(imports.length).toBeGreaterThan(0)
    for (const m of imports) expect(m).toMatch(/^\.\//)
  })
})
