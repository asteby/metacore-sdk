import { describe, expect, it } from 'vitest'
import { createStorefrontClient, StorefrontError } from '../index.js'
import { createMockStorefront } from './index.js'

// Contract 1.40.0: `buyer.consent`, `carts.redeemReminder` and `carts.optOutReminder`.
async function setup() {
  const mock = createMockStorefront()
  const sf = createStorefrontClient({ baseUrl: 'https://mock.local/api/gw', token: 'sk_mock', fetch: mock.fetch })
  const product = (await sf.products.list({ first: 1 })).nodes[0]!
  const cart = await sf.carts.create({ lines: [{ variant_id: product.variants[0]!.id, quantity: 1 }] })
  return { mock, sf, cart }
}

describe('reminder consent on the buyer (mock)', () => {
  it('stores consent per channel, stamps the time and keeps it when omitted later', async () => {
    const { sf, cart } = await setup()
    const next = await sf.carts.setBuyer(cart.id, {
      email: 'ana@example.com',
      locale: 'es-MX',
      consent: { reminders_email: true, notice_version: '2026-12-aviso-1', source: 'cart' },
    })
    expect(next.buyer.consent).toMatchObject({ reminders_email: true, reminders_whatsapp: false, notice_version: '2026-12-aviso-1', source: 'cart' })
    expect(typeof next.buyer.consent?.at).toBe('string')
    const again = await sf.carts.setBuyer(cart.id, { email: 'ana@example.com' })
    expect(again.buyer.consent?.reminders_email).toBe(true)
    const revoked = await sf.carts.setBuyer(cart.id, { email: 'ana@example.com', consent: { reminders_email: false } })
    expect(revoked.buyer.consent?.reminders_email).toBe(false)
  })

  it('refuses what the server refuses', async () => {
    const { sf, cart } = await setup()
    const call = (b: Parameters<typeof sf.carts.setBuyer>[1]) => sf.carts.setBuyer(cart.id, b).catch((e: unknown) => e as StorefrontError)
    expect(((await call({ email: 'a@b.co', consent: { reminders_email: true } })) as StorefrontError).status).toBe(400)
    expect(((await call({ email: 'a@b.co', consent: {} })) as StorefrontError).status).toBe(400)
    expect(((await call({ email: 'a@b.co', consent: { reminders_email: true, notice_version: 'v1', source: 'x' as never } })) as StorefrontError).status).toBe(400)
    expect(((await call({ consent: { reminders_email: true, notice_version: 'v1' } })) as StorefrontError).status).toBe(422)
    expect(((await call({ phone: '+525512345678', consent: { reminders_whatsapp: true, notice_version: 'bad version!' } })) as StorefrontError).status).toBe(400)
  })
})

describe('carts.redeemReminder / optOutReminder (mock)', () => {
  it('reopens the cart while it is active and says ordered once it was bought', async () => {
    const { mock, sf, cart } = await setup()
    const id = mock.announceReminder(cart.id)
    const r = await sf.carts.redeemReminder(id)
    expect(r.state).toBe('active')
    expect(r.cart?.id).toBe(cart.id)
    mock.state.carts.get(cart.id)!.checkedOut = true
    expect(await sf.carts.redeemReminder(id)).toEqual({ state: 'ordered' })
  })

  it('every dead link is the same 404', async () => {
    const { sf } = await setup()
    for (const id of ['00000000-0000-4000-8000-000000000000', 'nope', '']) {
      const err = await sf.carts.redeemReminder(id || 'x').catch((e: unknown) => e as StorefrontError)
      expect(err).toBeInstanceOf(StorefrontError)
      expect((err as StorefrontError).status).toBe(404)
    }
    const out = await sf.carts.optOutReminder('00000000-0000-4000-8000-000000000000').catch((e: unknown) => e as StorefrontError)
    expect((out as StorefrontError).status).toBe(404)
  })

  it('opt-out is idempotent, names channels (never the contact) and revokes the consent', async () => {
    const { mock, sf, cart } = await setup()
    await sf.carts.setBuyer(cart.id, { email: 'ana@example.com', consent: { reminders_email: true, notice_version: 'v1' } })
    const id = mock.announceReminder(cart.id)
    expect(await sf.carts.optOutReminder(id)).toEqual({ opted_out: true, channels: ['email'] })
    expect(await sf.carts.optOutReminder(id)).toEqual({ opted_out: true, channels: ['email'] })
    const after = await sf.carts.get(cart.id)
    expect(after?.buyer.consent).toMatchObject({ reminders_email: false, source: 'opt_out' })
  })
})
