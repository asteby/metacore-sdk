// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import axe from 'axe-core'
import type { Order, OrderLine } from '@asteby/storefront'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ImageLoader } from '../components.js'
import { OrderCard, OrderLines, OrderProductsStack } from './index.js'
import { demo } from './orders-fixtures.js'

afterEach(cleanup)
// happy-dom says every <img> is already complete; a browser says false while the file is in flight.
const proto = HTMLImageElement.prototype
const original = Object.getOwnPropertyDescriptor(proto, 'complete')
beforeEach(() => Object.defineProperty(proto, 'complete', { configurable: true, get: () => false }))
afterEach(() => (original ? Object.defineProperty(proto, 'complete', original) : delete (proto as { complete?: unknown }).complete))
const AXE = { rules: { 'color-contrast': { enabled: false } } }
const mxn = (amount: string) => ({ amount, currency_code: 'MXN' })
const line = (over: Partial<OrderLine> = {}): OrderLine => ({ title: 'Balata cerámica', variant_title: null, sku: 'BC-1', quantity: 2, unit: mxn('749.00'), total: mxn('1498.00'), image: { url: 'https://cdn.test/b.jpg', alt: null }, ...over })

describe('<OrderLines />', () => {
  it('shows picture, name, SKU, quantity, unit and line total', () => {
    const { container } = render(<OrderLines order={{ lines: [line({ variant_title: 'Delantera' })] }} locale="es-MX" />)
    const row = container.querySelector('[data-sf-order-line]')!
    expect(row.querySelector('img')!.getAttribute('src')).toBe('https://cdn.test/b.jpg')
    expect(row.querySelector('[data-sf-preview-body]')!.textContent).toBe('Balata cerámicaDelanteraSKU BC-1Cantidad 2 · $749.00 c/u')
    expect(row.querySelector('[data-sf-preview-total]')!.textContent).toBe('$1,498.00')
  })

  it('degrades: no image, deleted product, default variant and a malformed line never break the list', () => {
    const lines = [line({ image: null, variant_title: 'Default Title' }), line({ title: '', sku: null, image: null }), null, 'x', line({ image: { url: '' } as never, quantity: Number.NaN })] as unknown as OrderLine[]
    const { container } = render(<OrderLines order={{ lines }} locale="es-MX" />)
    expect(container.querySelectorAll('[data-sf-order-line]')).toHaveLength(3)
    expect(container.querySelector('[data-sf-preview-variant]')).toBeNull()
    expect(screen.getByText('Producto no disponible')).toBeTruthy()
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })

  it('speaks English and renders nothing for an order without lines', () => {
    const { container, rerender } = render(<OrderLines order={{ lines: [line()] }} locale="en-US" />)
    expect(container.querySelector('[data-sf-preview-meta]')!.textContent).toBe('Quantity 2 · MX$749.00 each')
    rerender(<OrderLines order={{ lines: [] }} />)
    expect(container.innerHTML).toBe('')
  })

  it('has no accessibility violations (demo order)', async () => {
    const { detail } = await demo()
    const { container } = render(<OrderLines order={await detail('ord_seed_shipped')} />)
    expect((await axe.run(container, AXE)).violations).toEqual([])
  })

  it('shows promised ship date on preorder order without shipments and on individual preorder lines', () => {
    const { container, rerender } = render(
      <OrderLines
        order={{
          ships_on: '2026-12-20',
          shipments: [],
          lines: [line({ ships_on: '2026-12-20', availability_status: 'preorder' })],
        }}
        locale="es-MX"
      />,
    )
    expect(container.querySelector('[data-sf-order-ships-on="2026-12-20"]')!.textContent).toContain('Tu pedido está apartado en preventa. Fecha estimada de envío:')
    expect(container.querySelector('[data-sf-order-line-ships="2026-12-20"]')!.textContent).toContain('Se enviará el')

    rerender(
      <OrderLines
        order={{
          ships_on: '2026-12-20',
          shipments: [],
          lines: [line({ ships_on: '2026-12-20', availability_status: 'preorder' })],
        }}
        locale="en-US"
      />,
    )
    expect(container.querySelector('[data-sf-order-ships-on="2026-12-20"]')!.textContent).toContain('Your preorder is reserved. Estimated ship date:')
    expect(container.querySelector('[data-sf-order-line-ships="2026-12-20"]')!.textContent).toContain('Ships on')
  })
})

describe('<OrderCard /> products', () => {
  it('shows the overlapped pictures with +N and none when there are no lines', () => {
    const lines = Array.from({ length: 6 }, (_, i) => line({ title: `P${i}`, sku: `S${i}` }))
    const order = { id: 'o1', number: '1001', created_at: null, total: mxn('10'), lines } as unknown as Order
    const { container, rerender } = render(<OrderCard order={order} orderHref={() => '/x'} />)
    expect(container.querySelectorAll('[data-sf-order-products] [data-sf-thumb]')).toHaveLength(3)
    expect(container.querySelector('[data-sf-thumb-more]')!.textContent).toBe('+3')
    rerender(<OrderCard order={{ ...order, lines: [] } as Order} orderHref={() => '/x'} />)
    expect(container.querySelector('[data-sf-order-products]')).toBeNull()
  })
})

describe('<OrderLines /> pictures (contract 1.39.0)', () => {
  const img = { url: 'https://cdn.test/white.png', alt: 'Balata blanca', width: 640, height: 480 }

  it('paints the picture with real size, lazy + async and alt from the image', () => {
    const { container } = render(<OrderLines order={{ lines: [line({ image: img, variant_id: 'var_1', product_id: 'prd_1' })] }} />)
    const el = container.querySelector('img')!
    expect(el.getAttribute('alt')).toBe('')
    expect(el.getAttribute('src')).toContain('white.png')
    expect(el.getAttribute('width')).toBe('640')
    expect(el.getAttribute('height')).toBe('480')
    expect(el.getAttribute('loading')).toBe('lazy')
    expect(el.getAttribute('decoding')).toBe('async')
    expect(container.querySelector('[data-sf-thumb-fallback]')).toBeNull()
  })

  it('shows variant_title under the title and keeps old lines (no ids, no variant) working', () => {
    const old = { title: 'Vieja', variant_title: null, sku: null, quantity: 1, unit: mxn('1.00'), total: mxn('1.00'), image: null } as OrderLine
    const { container } = render(<OrderLines order={{ lines: [line({ variant_title: 'Delantera' }), old] }} />)
    const rows = container.querySelectorAll('[data-sf-order-line]')
    expect(rows[0]!.querySelector('[data-sf-preview-variant]')!.textContent).toBe('Delantera')
    expect(rows[1]!.querySelector('[data-sf-preview-variant]')).toBeNull()
  })

  it('placeholder only without a picture, and a broken picture falls back to initials', () => {
    const { container } = render(<OrderLines order={{ lines: [line({ image: null, title: 'Balata cerámica' }), line({ image: img })] }} />)
    const rows = container.querySelectorAll('[data-sf-order-line]')
    expect(rows[0]!.querySelector('[data-sf-thumb-initial]')!.textContent).toBe('BC')
    expect(rows[1]!.querySelector('[data-sf-thumb-fallback]')).toBeNull()
    fireEvent.error(rows[1]!.querySelector('img')!)
    expect(rows[1]!.querySelector('[data-sf-thumb-initial]')!.textContent).toBe('BC')
    expect(rows[1]!.querySelector('img')).toBeNull()
  })

  it('applies the loader to lines and to the stack', () => {
    const loader: ImageLoader = (src, width) => `${src}?w=${width}&fm=webp`
    const order = { lines: [line({ image: img })] }
    const { container } = render(
      <>
        <OrderLines order={order} loader={loader} />
        <OrderProductsStack order={order} loader={loader} />
      </>,
    )
    const srcs = [...container.querySelectorAll('img')].map((i) => i.getAttribute('srcset') ?? '')
    expect(srcs).toHaveLength(2)
    for (const s of srcs) expect(s).toMatch(/white\.png\?w=\d+&fm=webp/)
  })

  it('never filters, blends or dims the picture and has no dark surface in the CSS', () => {
    const css = readFileSync(resolve(process.cwd(), 'src/ui/product-preview.css'), 'utf8')
    expect(css).not.toMatch(/mix-blend-mode|filter\s*:|backdrop-filter|brightness\(|invert\(/)
    const imgRule = css.match(/\[data-sf-thumb\]\s*>\s*img\s*\{[^}]*\}/)![0]
    expect(imgRule).not.toMatch(/(^|[;{\s])opacity\s*:/)
    expect(imgRule).toContain('object-fit: contain')
    expect(css).not.toMatch(/data-theme="dark"\]\s*\[data-sf-thumb\]/)
    expect(css).toMatch(/--_surface:\s*var\(--sf-thumb-surface,\s*#f4f4f5\)/)
  })

  it('has no accessibility violations with and without picture', async () => {
    const { container } = render(<OrderLines order={{ lines: [line({ image: img, variant_title: 'Delantera' }), line({ image: null, title: 'Otra' })] }} />)
    expect((await axe.run(container, AXE)).violations).toEqual([])
  })
})
