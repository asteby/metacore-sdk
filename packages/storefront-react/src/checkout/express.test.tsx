// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import etaGolden from './eta.golden.json'
import type { ShippingRate } from '@asteby/storefront'
import { DeliveryOptions, deliveryMessages, rateBadges, rateEta, rateEtaMinutes, rateEtaWindowMinutes, rateSpeed, recommendRates } from './index.js'

afterEach(cleanup)

const rate = (id: string, amount: string, over: Partial<ShippingRate> = {}): ShippingRate => ({
  id,
  title: id,
  cost: { amount, currency_code: 'MXN' },
  eta: null,
  ...over,
})

const express = rate('n9:exp', '180.00', {
  provider: 'noventa9minutos',
  carrier: '99minutos',
  title: 'Entrega exprés',
  delivery_type: 'on_demand',
  eta: '60 a 90 min',
  x_eta_minutes_min: 60,
  x_eta_minutes_max: 90,
})
const standard = rate('sk:std', '120.00', { provider: 'skydropx', carrier: 'estafeta', title: 'Terrestre', delivery_type: 'door', eta_days_min: 2, eta_days_max: 4 })
const cheap = rate('flat:std', '99.00', { provider: 'shipping_flat', title: 'Estándar', delivery_type: 'door', eta_days_min: 3, eta_days_max: 5 })

describe('rateEta with minutes', () => {
  const es = deliveryMessages('es-MX')
  const en = deliveryMessages('en-US')
  it('shows minutes under two hours, hours from there, and wins over business days', () => {
    expect(rateEta({ eta: null, x_eta_minutes_min: 60, x_eta_minutes_max: 90 }, es)).toBe('Llega en 60 a 90 min')
    expect(rateEta({ eta: null, x_eta_minutes_max: 45 }, es)).toBe('Llega en 45 min')
    expect(rateEta({ eta: null, x_eta_minutes_min: 120, x_eta_minutes_max: 240 }, es)).toBe('Llega en 2 a 4 h')
    expect(rateEta({ eta: null, x_eta_minutes_min: 120, x_eta_minutes_max: 180 }, en, { locale: 'en' })).toBe('Arrives in 2 to 3 h')
    expect(rateEta({ eta: 'x', eta_days_min: 2, eta_days_max: 3, x_eta_minutes_min: 60, x_eta_minutes_max: 60 }, es)).toBe('Llega en 60 min')
  })
  it('ignores an invalid window (a swapped one is not repaired) and falls back to days then to the eta text', () => {
    expect(rateEta({ eta: null, x_eta_minutes_min: 90, x_eta_minutes_max: 60 }, es)).toBeNull()
    expect(rateEta({ eta: '1 h', x_eta_minutes_min: 90, x_eta_minutes_max: 60 }, es)).toBe('1 h')
    expect(rateEta({ eta: '60 a 90 min', x_eta_minutes_min: 0, x_eta_minutes_max: Number.NaN }, es)).toBe('60 a 90 min')
    expect(rateEta({ eta: null, eta_days_min: 2, eta_days_max: 3, x_eta_minutes_min: -5 }, es)).toBe('Llega en 2 a 3 días hábiles')
  })
  it('keeps the ship-date text for preorder carts', () => {
    expect(rateEta({ eta: null, x_eta_minutes_min: 60, x_eta_minutes_max: 90 }, es, { shipsOn: '2030-01-10' })).toMatch(/^Envío el /)
  })
})

describe('ETA window: the single rule shared with Go (eta.golden.json)', () => {
  type Case = { name: string; min: number | null; max: number | null; ok: boolean; lo?: number; hi?: number }
  const golden = etaGolden as Case[]  // copy of addons shared/shipspec/testdata/eta.golden.json (the Go rule's vector)
  it('the vector is loaded', () => expect(golden.length).toBeGreaterThan(5))
  for (const c of golden) {
    it(c.name, () => {
      const rate = { ...(c.min !== null ? { x_eta_minutes_min: c.min } : {}), ...(c.max !== null ? { x_eta_minutes_max: c.max } : {}) }
      const w = rateEtaWindowMinutes(rate)
      if (!c.ok) {
        expect(w).toBeNull()
        expect(rateEtaMinutes({ ...rate, eta_days_min: undefined, eta_days_max: undefined })).toBeNull()
      } else {
        expect(w).toEqual({ min: c.lo, max: c.hi })
        expect(rateEtaMinutes(rate)).toBe(c.hi)
      }
    })
  }
})

describe('rateSpeed and comparable time', () => {
  it('maps only on_demand and same_day; legacy and unknown values are neutral', () => {
    expect(rateSpeed({ delivery_type: 'on_demand' })).toBe('express')
    expect(rateSpeed({ delivery_type: 'same_day' })).toBe('same_day')
    for (const t of ['door', 'branch', 'pickup', 'home', 'pickup_point', 'drone', '', null, undefined]) expect(rateSpeed({ delivery_type: t })).toBeNull()
  })
  it('puts minutes before days', () => {
    expect(rateEtaMinutes(express)).toBe(90)
    expect(rateEtaMinutes(standard)).toBe(4 * 1440)
    expect(rateEtaMinutes(rate('x', '1'))).toBeNull()
  })
})

describe('cheapest / fastest with minutes', () => {
  it('badges: the express rate is the fastest, the flat one the cheapest', () => {
    const b = rateBadges([express, standard, cheap])
    expect(b.get('n9:exp')).toEqual(['fastest'])
    expect(b.get('flat:std')).toEqual(['cheapest'])
  })
  it('recommendRates tags the same', () => {
    const plan = recommendRates([standard, express, cheap])
    const tagsOf = (id: string) => plan.recommended.find((x) => x.rate.id === id)?.tags
    expect(tagsOf('n9:exp')).toContain('fastest')
    expect(tagsOf('flat:std')).toContain('cheapest')
  })
  it('groups the "more options" by provider when asked', () => {
    const many = [
      rate('a1', '100', { provider: 'skydropx', carrier: 'fedex', eta_days_min: 2, eta_days_max: 2 }),
      rate('a2', '110', { provider: 'skydropx', carrier: 'dhl', eta_days_min: 3, eta_days_max: 3 }),
      rate('a3', '120', { provider: 'envia', carrier: 'fedex', eta_days_min: 4, eta_days_max: 4 }),
      rate('a4', '130', { provider: 'envia', carrier: 'ups', eta_days_min: 5, eta_days_max: 5 }),
      rate('a5', '140', { provider: 'skydropx', carrier: 'estafeta', eta_days_min: 6, eta_days_max: 6 }),
      rate('a6', '150', { provider: 'envia', carrier: 'paquetexpress', eta_days_min: 7, eta_days_max: 7 }),
    ]
    const byProvider = recommendRates(many, { groupBy: 'provider' }).more
    expect(byProvider.length).toBeGreaterThan(0)
    expect(byProvider.every((g) => ['skydropx', 'envia'].includes(g.key))).toBe(true)
    expect(recommendRates(many).more.some((g) => !['skydropx', 'envia'].includes(g.key))).toBe(true)
  })
})

describe('<DeliveryOptions> express presentation', () => {
  it('shows the Exprés chip and the window in minutes', () => {
    const { container } = render(<DeliveryOptions rates={[cheap, standard, express]} locale="es-MX" />)
    expect(screen.getByRole('radio', { name: /exprés/i })).toBeTruthy()
    const chips = container.querySelectorAll('[data-sf-delivery-badge="express"]')
    expect(chips).toHaveLength(1)
    expect(chips[0]?.textContent).toBe('Exprés')
    expect(container.textContent).toContain('Llega en 60 a 90 min')
  })
  it('same_day gets its own chip, in English too, and badges={false} hides it', () => {
    const sd = rate('sd', '150', { delivery_type: 'same_day', carrier: 'estafeta', title: 'Hoy', eta: 'Hoy antes de las 9 pm' })
    const { container, rerender } = render(<DeliveryOptions rates={[standard, sd]} locale="en-US" />)
    expect(container.querySelector('[data-sf-delivery-badge="same_day"]')?.textContent).toBe('Same day')
    rerender(<DeliveryOptions rates={[standard, sd]} locale="en-US" badges={false} />)
    expect(container.querySelector('[data-sf-delivery-badge="same_day"]')).toBeNull()
  })
  it('messages override the chip text (i18n)', () => {
    const { container } = render(<DeliveryOptions rates={[standard, express]} messages={{ express: 'Flash' }} />)
    expect(container.querySelector('[data-sf-delivery-badge="express"]')?.textContent).toBe('Flash')
  })
  it('layout=recommended with groupBy=provider groups by integration', () => {
    const carriers = ['fedex', 'dhl', 'ups', 'estafeta', 'redpack', 'paquetexpress']
    const many = carriers.map((c, i) => rate(`r${i}`, String(100 + i * 10), { provider: i % 2 ? 'envia' : 'skydropx', carrier: c, eta_days_min: i + 1, eta_days_max: i + 1 }))
    const { container } = render(<DeliveryOptions rates={many} layout="recommended" groupBy="provider" />)
    const groups = [...container.querySelectorAll('[data-sf-delivery-group]')].map((g) => g.getAttribute('data-sf-delivery-group'))
    expect(groups.length).toBeGreaterThan(0)
    expect(groups.every((g) => g === 'envia' || g === 'skydropx')).toBe(true)
  })
  it('has no axe violations with the chip', async () => {
    const { container } = render(
      <fieldset>
        <legend>Envío</legend>
        <DeliveryOptions rates={[cheap, standard, express]} />
      </fieldset>,
    )
    const res = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(res.violations).toEqual([])
  })
})
