import { describe, expect, it } from 'vitest'
import {
  availabilityMessages,
  availabilityShipNotice,
  availabilityView,
  cartLineProblemView,
  cartPreorderSummary,
  cartShipDate,
  lineShipDate,
  lineShipLabel,
  productAvailability,
  resolveAvailability,
  schemaAvailability,
  shipDateState,
} from './availability.js'
import type { Availability, AvailabilityStatus } from './types.js'

const base: Availability = { status: 'in_stock', quantity: null, max_per_order: null, restock_eta: null, preorder_release_at: null, notify_available: false }
const av = (patch: Partial<Availability>): Availability => ({ ...base, ...patch })

describe('availabilityView (table)', () => {
  type Row = [name: string, input: Availability, locale: string, expected: Record<string, unknown>]
  const rows: Row[] = [
    ['in_stock es', av({}), 'es-MX', { tone: 'success', label: 'Disponible', sublabel: null, ctaLabel: 'Agregar al carrito', ctaEnabled: true, showNotify: false, showOnCard: false }],
    ['in_stock en', av({}), 'en', { label: 'In stock', ctaLabel: 'Add to cart' }],
    ['low_stock with n', av({ status: 'low_stock', quantity: 3, max_per_order: 3 }), 'es', { tone: 'warning', label: 'Quedan 3', srText: 'Quedan solo 3 piezas', ctaEnabled: true, maxPerOrder: 3, showOnCard: true }],
    ['low_stock with n en', av({ status: 'low_stock', quantity: 1 }), 'en-US', { label: 'Only 1 left' }],
    ['low_stock without n (no invented number)', av({ status: 'low_stock' }), 'es', { label: 'Pocas piezas', srText: 'Quedan pocas piezas' }],
    ['out_of_stock', av({ status: 'out_of_stock' }), 'es', { tone: 'danger', label: 'Agotado', ctaLabel: 'Agotado', ctaEnabled: false, showNotify: false, showOnCard: true }],
    ['out_of_stock + notify', av({ status: 'out_of_stock', notify_available: true }), 'es', { showNotify: true }],
    ['backorder with eta', av({ status: 'backorder', restock_eta: '2026-11-05' }), 'es', { tone: 'info', label: 'Bajo pedido', ctaLabel: 'Pedir bajo pedido', ctaEnabled: true, sublabel: 'Se envía a partir del 5 de noviembre de 2026', showNotify: false }],
    ['backorder without eta', av({ status: 'backorder' }), 'es', { sublabel: null, srText: 'Disponible bajo pedido' }],
    ['preorder with date', av({ status: 'preorder', preorder_release_at: '2026-12-01T06:00:00Z' }), 'en', { label: 'Pre-order', ctaEnabled: true, sublabel: 'Available on December 1, 2026' }],
    ['preorder falls back to eta', av({ status: 'preorder', restock_eta: '2026-12-15' }), 'es', { sublabel: 'Sale a la venta el 15 de diciembre de 2026' }],
    ['max_per_order 0 is no cap', av({ max_per_order: 0 }), 'es', { maxPerOrder: null }],
    ['unknown status -> out_of_stock', { ...base, status: 'whatever' as AvailabilityStatus }, 'es', { status: 'out_of_stock', ctaEnabled: false }],
    ['unknown locale -> es', av({}), 'fr', { label: 'Disponible' }],
  ]
  it.each(rows)('%s', (_n, input, locale, expected) => {
    expect(availabilityView(input, locale)).toMatchObject(expected)
  })

  it('overrides texts per key, not logic', () => {
    const v = availabilityView(av({ status: 'low_stock', quantity: 2 }), 'es', { messages: { 'status.low_stock_n': '¡Últimas {n}!' } })
    expect(v.label).toBe('¡Últimas 2!')
    expect(v.tone).toBe('warning')
    expect(availabilityMessages('es', { 'bogus.key': 'x' } as never)['status.in_stock']).toBe('Disponible')
  })

  it('never puts a hidden quantity in any text', () => {
    for (const status of ['in_stock', 'out_of_stock', 'backorder', 'preorder'] as const) {
      const v = availabilityView(av({ status }), 'es')
      expect(`${v.label} ${v.srText} ${v.ctaLabel}`).not.toMatch(/\d/)
    }
  })
})

describe('resolveAvailability polyfill', () => {
  it('uses the server availability when present', () => {
    const a = av({ status: 'backorder' })
    expect(resolveAvailability({ available_for_sale: false, quantity_available: 0, availability: a })).toBe(a)
  })

  const cases: [string, { available_for_sale: boolean; quantity_available: number | null }, number | undefined, Partial<Availability>][] = [
    ['untracked', { available_for_sale: true, quantity_available: null }, undefined, { status: 'in_stock', quantity: null, max_per_order: null }],
    ['plenty', { available_for_sale: true, quantity_available: 40 }, undefined, { status: 'in_stock', max_per_order: 40 }],
    ['low by shop threshold', { available_for_sale: true, quantity_available: 4 }, 5, { status: 'low_stock', quantity: 4 }],
    ['at threshold', { available_for_sale: true, quantity_available: 5 }, 5, { status: 'low_stock' }],
    ['above threshold', { available_for_sale: true, quantity_available: 6 }, 5, { status: 'in_stock' }],
    ['no threshold never low', { available_for_sale: true, quantity_available: 1 }, undefined, { status: 'in_stock' }],
    ['not for sale', { available_for_sale: false, quantity_available: 0 }, 5, { status: 'out_of_stock', quantity: null, max_per_order: null }],
    ['flag says sale but zero', { available_for_sale: true, quantity_available: 0 }, undefined, { status: 'out_of_stock' }],
    ['never offers notify (old servers have no route)', { available_for_sale: false, quantity_available: 0 }, undefined, { notify_available: false }],
  ]
  it.each(cases)('%s', (_n, src, lowStockThreshold, expected) => {
    expect(resolveAvailability(src, { lowStockThreshold })).toMatchObject(expected)
  })

  it('ignores a malformed availability', () => {
    expect(resolveAvailability({ available_for_sale: false, quantity_available: 0, availability: {} as Availability }).status).toBe('out_of_stock')
  })

  it('product summary: best state among variants', () => {
    const v = (available_for_sale: boolean, quantity_available: number | null) => ({ available_for_sale, quantity_available }) as never
    expect(productAvailability({ available_for_sale: true, variants: [v(false, 0), v(true, 9)] }).status).toBe('in_stock')
    expect(productAvailability({ available_for_sale: false, variants: [v(false, 0), v(false, 0)] }).status).toBe('out_of_stock')
  })
})

describe('cartLineProblemView', () => {
  it('out of stock: only remove', () => {
    const v = cartLineProblemView({ code: 'out_of_stock', max_quantity: 0 }, 'es')
    expect(v).toMatchObject({ message: 'Ya no hay existencias', adjustTo: null, adjustLabel: null, removeLabel: 'Quitar' })
  })
  it('insufficient with visible max: adjust to N', () => {
    expect(cartLineProblemView({ code: 'insufficient_stock', max_quantity: 2 }, 'es', { lineQuantity: 5 })).toMatchObject({ message: 'Solo puedes llevar 2', adjustTo: 2, adjustLabel: 'Ajustar a 2' })
  })
  it('insufficient with hidden max: no number, no adjust', () => {
    const v = cartLineProblemView({ code: 'insufficient_stock', max_quantity: null }, 'en')
    expect(v.message).toBe('Not enough stock for this quantity')
    expect(v.adjustTo).toBeNull()
  })
  it('max equal to the line quantity: no adjust', () => {
    expect(cartLineProblemView({ code: 'insufficient_stock', max_quantity: 5 }, 'es', { lineQuantity: 5 }).adjustTo).toBeNull()
  })
  it('accepts an error line', () => {
    expect(cartLineProblemView({ line_id: 'l', variant_id: 'v', sku: 's', status: 'out_of_stock', max_quantity: null }, 'es').code).toBe('out_of_stock')
  })
})

describe('schemaAvailability', () => {
  it.each([
    ['in_stock', 'InStock'],
    ['low_stock', 'LimitedAvailability'],
    ['out_of_stock', 'OutOfStock'],
    ['backorder', 'BackOrder'],
    ['preorder', 'PreOrder'],
    ['nope', 'OutOfStock'],
  ])('%s', (s, name) => expect(schemaAvailability(s)).toBe(`https://schema.org/${name}`))
})

describe('lineShipDate / lineShipLabel', () => {
  const av = (restock_eta: string | null, preorder_release_at: string | null) => ({ status: 'backorder' as const, restock_eta, preorder_release_at })
  it('prefers ships_on, then restock_eta, then the date part of preorder_release_at', () => {
    expect(lineShipDate({ ships_on: '2026-11-02', availability: av('2026-12-01', null) })).toBe('2026-11-02')
    expect(lineShipDate({ availability: av('2026-12-01', '2027-01-01') })).toBe('2026-12-01')
    expect(lineShipDate({ ships_on: null, availability: av(null, '2027-01-15T10:00:00Z') })).toBe('2027-01-15')
  })
  it('null without a date or with garbage', () => {
    expect(lineShipDate({})).toBeNull()
    expect(lineShipDate({ ships_on: 'pronto', availability: av(null, null) })).toBeNull()
  })
  it('localized label', () => {
    expect(lineShipLabel({ ships_on: '2026-11-02' }, 'es-MX')).toBe('Se enviará el: 2 de noviembre de 2026')
    expect(lineShipLabel({ ships_on: '2026-11-02' }, 'en-US')).toBe('Ships on: November 2, 2026')
    expect(lineShipLabel({}, 'es-MX')).toBeNull()
  })
})

describe('availabilityShipNotice (aviso de la ficha de producto)', () => {
  it('preventa con fecha: titular con la fecha y la nota de que el pedido se envía completo', () => {
    const n = availabilityShipNotice(av({ status: 'preorder', preorder_release_at: '2026-11-26T00:00:00Z' }), 'es-MX', { formatDate: (d) => d.split('-').reverse().join('-') })
    expect(n).toEqual({
      status: 'preorder',
      date: '2026-11-26',
      headline: 'Este producto se enviará el: 26-11-2026',
      note: 'En la compra de productos en preventa, el pedido se enviará completo hasta la fecha de disponibilidad.',
    })
  })

  it('en inglés y con la fecha larga por omisión (UTC: igual en servidor y navegador)', () => {
    const n = availabilityShipNotice(av({ status: 'preorder', preorder_release_at: '2026-11-26T00:00:00Z' }), 'en-US')
    expect(n?.headline).toBe('This product will ship on: November 26, 2026')
    expect(n?.note).toContain('ships together')
  })

  it('bajo pedido usa restock_eta y su propia nota; sin fecha no promete ninguna', () => {
    const withEta = availabilityShipNotice(av({ status: 'backorder', restock_eta: '2026-12-01' }), 'es', { formatDate: (d) => d })
    expect(withEta).toMatchObject({ status: 'backorder', date: '2026-12-01', headline: 'Este producto se enviará el: 2026-12-01' })
    expect(withEta?.note).toContain('bajo pedido')
    const noEta = availabilityShipNotice(av({ status: 'backorder' }), 'es')
    expect(noEta).toMatchObject({ status: 'backorder', date: null, headline: null })
    expect(availabilityShipNotice(av({ status: 'preorder' }), 'es')?.headline).toBeNull()
  })

  it('cualquier otro estado (o nada) no genera aviso', () => {
    for (const status of ['in_stock', 'low_stock', 'out_of_stock'] as const) expect(availabilityShipNotice(av({ status }), 'es')).toBeNull()
    expect(availabilityShipNotice(null, 'es')).toBeNull()
    expect(availabilityShipNotice(undefined, 'es')).toBeNull()
  })

  it('una fecha que no es fecha no se pinta', () => {
    expect(availabilityShipNotice(av({ status: 'preorder', preorder_release_at: 'pronto' }), 'es')?.date).toBeNull()
  })

  it('los textos se pueden sustituir por tienda', () => {
    const n = availabilityShipNotice(av({ status: 'preorder', preorder_release_at: '2026-11-26' }), 'es', { messages: { 'notice.ships_on': 'Sale el {date}', 'notice.preorder_note': 'Nota propia.' }, formatDate: (d) => d })
    expect(n?.headline).toBe('Sale el 2026-11-26')
    expect(n?.note).toBe('Nota propia.')
  })

  it('RFC 3339 con offset no diverge por un día entre availabilityView, availabilityShipNotice y lineShipDate', () => {
    // 2026-12-01T22:00:00-06:00 === 2026-12-02T04:00:00Z -> UTC calendar date 2026-12-02
    const ts = '2026-12-01T22:00:00-06:00'
    const a = av({ status: 'preorder', preorder_release_at: ts })
    const view = availabilityView(a, 'en-US')
    const notice = availabilityShipNotice(a, 'en-US')
    const lineDate = lineShipDate({ availability: a })
    expect(lineDate).toBe('2026-12-02')
    expect(notice?.date).toBe('2026-12-02')
    expect(notice?.headline).toBe('This product will ship on: December 2, 2026')
    expect(view.sublabel).toBe('Available on December 2, 2026')
  })

  it('unifica precedencia de fecha para preorder (preorder_release_at ?? restock_eta) y backorder (restock_eta ?? preorder_release_at)', () => {
    const preBoth = av({ status: 'preorder', preorder_release_at: '2026-12-10T12:00:00Z', restock_eta: '2026-12-20' })
    expect(availabilityShipNotice(preBoth, 'es')?.date).toBe('2026-12-10')
    expect(lineShipDate({ availability: preBoth })).toBe('2026-12-10')

    const preFallback = av({ status: 'preorder', preorder_release_at: null, restock_eta: '2026-12-20' })
    expect(availabilityShipNotice(preFallback, 'es')?.date).toBe('2026-12-20')
    expect(availabilityView(preFallback, 'es').sublabel).toBe('Sale a la venta el 20 de diciembre de 2026')
    expect(lineShipDate({ availability: preFallback })).toBe('2026-12-20')

    const backFallback = av({ status: 'backorder', restock_eta: null, preorder_release_at: '2026-12-25T00:00:00Z' })
    expect(availabilityShipNotice(backFallback, 'es')?.date).toBe('2026-12-25')
    expect(availabilityView(backFallback, 'es').sublabel).toBe('Se envía a partir del 25 de diciembre de 2026')
    expect(lineShipDate({ availability: backFallback })).toBe('2026-12-25')

    // CartLine explicit ships_on always wins over availability
    expect(lineShipDate({ ships_on: '2026-11-30', availability: preBoth })).toBe('2026-11-30')
    // Falls back to merchandise.availability when line.availability is absent
    expect(lineShipDate({ merchandise: { availability: preBoth } })).toBe('2026-12-10')
  })

  it('rechaza fechas imposibles como 2026-02-30', () => {
    expect(lineShipDate({ ships_on: '2026-02-30' })).toBeNull()
    expect(availabilityShipNotice(av({ status: 'preorder', preorder_release_at: '2026-02-30' }), 'es')?.date).toBeNull()
  })
})

describe('shipDateState y manejo de fechas vencidas (now opcional)', () => {
  it('clasifica future, today, overdue y unknown', () => {
    const ref = new Date('2026-12-05T15:00:00Z')
    expect(shipDateState('2026-12-10', ref)).toBe('future')
    expect(shipDateState('2026-12-05', ref)).toBe('today')
    expect(shipDateState('2026-12-04', ref)).toBe('overdue')
    expect(shipDateState('2026-12-04', '2026-12-05')).toBe('overdue')
    expect(shipDateState(null, ref)).toBe('unknown')
    expect(shipDateState('pronto', ref)).toBe('unknown')
    expect(shipDateState('2026-12-10', null)).toBe('unknown')
  })

  it('sin now mantiene comportamiento puro SSR; con now suprime promesas vencidas', () => {
    const past = av({ status: 'preorder', preorder_release_at: '2026-11-01T00:00:00Z' })
    expect(availabilityView(past, 'es').sublabel).toBe('Sale a la venta el 1 de noviembre de 2026')
    expect(availabilityView(past, 'es').shipDateState).toBeUndefined()

    const overdueView = availabilityView(past, 'es', { now: '2026-12-01' })
    expect(overdueView.sublabel).toBeNull()
    expect(overdueView.shipDateState).toBe('overdue')

    const todayView = availabilityView(past, 'es', { now: '2026-11-01' })
    expect(todayView.sublabel).toBe('Sale a la venta el 1 de noviembre de 2026')
    expect(todayView.shipDateState).toBe('today')

    const overdueNotice = availabilityShipNotice(past, 'es', { now: '2026-12-01' })
    expect(overdueNotice?.headline).toBeNull()
    expect(overdueNotice?.dateState).toBe('overdue')
    expect(overdueNotice?.note).toContain('preventa')
  })
})

describe('cartShipDate y cartPreorderSummary', () => {
  it('cartShipDate devuelve la fecha más tardía entre todas las líneas o null', () => {
    expect(cartShipDate(null)).toBeNull()
    expect(cartShipDate({ lines: [] })).toBeNull()
    expect(
      cartShipDate({
        lines: [
          { availability: av({ status: 'in_stock' }) },
          { ships_on: '2026-12-05', availability: av({ status: 'preorder', preorder_release_at: '2026-12-01T00:00:00Z' }) },
          { availability: av({ status: 'backorder', restock_eta: '2026-12-18' }) },
        ],
      }),
    ).toBe('2026-12-18')
  })

  it('cartPreorderSummary detecta carrito normal, solo preventa, y carrito mixto', () => {
    expect(cartPreorderSummary({ lines: [{ availability: av({ status: 'in_stock' }) }] })).toEqual({
      hasPreorder: false,
      hasBackorder: false,
      hasInStock: true,
      isMixed: false,
      shipsOn: null,
      delayedLineCount: 0,
    })

    expect(
      cartPreorderSummary({
        lines: [
          { availability: av({ status: 'in_stock' }) },
          { availability: av({ status: 'preorder', preorder_release_at: '2026-12-10T00:00:00Z' }) },
          { availability: av({ status: 'backorder', restock_eta: '2026-12-20' }) },
        ],
      }),
    ).toEqual({
      hasPreorder: true,
      hasBackorder: true,
      hasInStock: true,
      isMixed: true,
      shipsOn: '2026-12-20',
      delayedLineCount: 2,
    })

    expect(
      cartPreorderSummary({
        lines: [{ availability: av({ status: 'preorder', preorder_release_at: '2026-12-10T00:00:00Z' }) }],
      }),
    ).toEqual({
      hasPreorder: true,
      hasBackorder: false,
      hasInStock: false,
      isMixed: false,
      shipsOn: '2026-12-10',
      delayedLineCount: 1,
    })
  })
})
