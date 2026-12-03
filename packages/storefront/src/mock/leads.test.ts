import { describe, expect, it } from 'vitest'
import { createMockStorefront } from './index.js'

describe('newsletter lead mock', () => {
  it('validates input, scope, idempotency and UTF-8 UTM limits', async () => {
    const mock = createMockStorefront()
    const lead = { request_id: 'request-1', email: 'TEST@example.com', consent: true, form_id: 'newsletter', consent_locale: 'es', consent_text_version: 'v1', utm_source: 'é'.repeat(128) }
    const send = (body: unknown, token = 'sk_test') => mock.fetch('https://mock.local/api/gw/storefront/leads', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const created = await send(lead)
    expect(created.status).toBe(201)
    const result = await created.json()
    const repeated = await send({ ...lead, email: 'test@example.com' })
    expect(repeated.status).toBe(200)
    expect(await repeated.json()).toEqual(result)
    expect((await send({ ...lead, email: 'other@example.com' })).status).toBe(409)
    expect((await send({ ...lead, request_id: 'another', utm_source: 'é'.repeat(129) })).status).toBe(400)
    expect((await send({ ...lead, utm_source: 'a\nb' })).status).toBe(400)
    expect((await send({ ...lead, consent: false })).status).toBe(400)
    expect((await send(lead, 'pk_test')).status).toBe(403)
  })
})
