// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, renderHook, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import type { Product, ProductVariant } from '@asteby/storefront'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FavoriteButton, ProductCard, createFavoritesAdapter, localStorageFavorites, productCardAction, useFavorites } from './index'

afterEach(cleanup)
const AXE = { iframes: false, rules: { 'color-contrast': { enabled: false } } }
const usd = (amount: string) => ({ amount, currency_code: 'USD' })

const variant = (id: string, opts: [string, string][], available = true): ProductVariant => ({
  id,
  sku: id,
  title: opts.map((o) => o[1]).join(' / '),
  selected_options: opts.map(([name, value]) => ({ name, value })),
  price: usd('10.00'),
  compare_at_price: null,
  available_for_sale: available,
  quantity_available: null,
  image: null,
  barcode: null,
})

const base = (over: Partial<Product> = {}): Product =>
  ({
    id: 'p1',
    handle: 'ares',
    title: 'ARES Pre-workout',
    description: '',
    description_html: '',
    vendor: null,
    product_type: null,
    category: { id: 'c', handle: 'pre', title: 'Pre-entrenos' },
    tags: [],
    attributes: {},
    featured_image: { url: 'https://cdn.test/a.jpg', alt: 'a', width: 600, height: 600 },
    images: [
      { url: 'https://cdn.test/a.jpg', alt: 'a', width: 600, height: 600 },
      { url: 'https://cdn.test/b.jpg', alt: 'b', width: 600, height: 600 },
    ],
    options: [],
    variants: [variant('v1', [])],
    price_range: { min: usd('10.00'), max: usd('10.00') },
    compare_at_price_range: null,
    available_for_sale: true,
    seo: { title: null, description: null },
    updated_at: '2026-01-01T00:00:00Z',
    ...over,
  }) as unknown as Product

const flavors = base({
  options: [
    {
      name: 'Sabor',
      values: ['Uva', 'Sandía', 'Mango'],
      value_details: [
        { value: 'Uva', label: 'Uva', kind: 'color', colors: ['#6b21a8'] },
        { value: 'Sandía', label: 'Sandía', kind: 'color', colors: ['#dc2626'] },
        { value: 'Mango', label: 'Mango', kind: 'emoji', emoji: '🥭' },
      ],
    },
  ],
  variants: [variant('u', [['Sabor', 'Uva']]), variant('s', [['Sabor', 'Sandía']]), variant('m', [['Sabor', 'Mango']])],
  price_range: { min: usd('10.00'), max: usd('12.00') },
})

describe('productCardAction', () => {
  it('one sellable variant and nothing to choose -> add; choices -> options; nothing to buy -> sold-out', () => {
    expect(productCardAction(base()).mode).toBe('add')
    expect(productCardAction(flavors).mode).toBe('options')
    expect(productCardAction(base({ available_for_sale: false })).mode).toBe('sold-out')
    expect(productCardAction(base({ variants: [variant('v1', [], false)] })).mode).toBe('sold-out')
    const sizes = base({ options: [{ name: 'Talla', values: ['M', 'L'] }], variants: [variant('m', [['Talla', 'M']]), variant('l', [['Talla', 'L'], ], false)] })
    // one size left, but the buyer can still see (and wants to know about) the other: choose, do not guess
    expect(productCardAction(sizes).mode).toBe('options')
  })
})

describe('ProductCard', () => {
  it('server HTML: one title link to the page, eyebrow from the category, price, the second photo for hover', () => {
    const html = renderToString(<ProductCard product={base()} href="/p/ares" presentation="30 porciones" />)
    expect(html).toContain('href="/p/ares"')
    expect(html).toContain('Pre-entrenos')
    expect(html).toContain('30 porciones')
    expect(html).toContain('b.jpg')
    expect(html).toContain('<h3')
  })

  it('contextual action: Add (button) with nothing to choose, Choose options (link) with choices, Sold out otherwise', () => {
    const onAdd = vi.fn()
    const add = render(<ProductCard product={base()} href="/p/ares" onAdd={onAdd} />)
    fireEvent.click(add.getByRole('button', { name: 'Agregar' }))
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ id: 'v1' }))
    cleanup()
    const opts = render(<ProductCard product={flavors} href="/p/ares" />)
    expect(opts.getByRole('link', { name: 'Elegir opciones: ARES Pre-workout' }).getAttribute('href')).toBe('/p/ares')
    cleanup()
    expect(renderToString(<ProductCard product={base({ available_for_sale: false })} href="/x" />)).toContain('Agotado')
    expect(renderToString(<ProductCard product={flavors} href="/x" locale="en" />)).toContain('Choose options')
  })

  it('without onAdd the add case still offers the page; action="none" draws none; renderAction replaces it', () => {
    expect(renderToString(<ProductCard product={base()} href="/x" />)).toContain('Elegir opciones')
    expect(renderToString(<ProductCard product={base()} href="/x" action="none" />)).not.toContain('Elegir opciones')
    expect(renderToString(<ProductCard product={base()} href="/x" renderAction={({ action }) => <i>{action.mode}</i>} />)).toContain('<i>add</i>')
  })

  it('flavor thumbnails come from value_details through Swatch, with the text for assistive technology and "+N more"', () => {
    const { container } = render(<ProductCard product={flavors} href="/x" maxSwatches={2} />)
    const list = container.querySelector('[data-sf-card-swatches]')!
    expect(list.getAttribute('aria-label')).toBe('Opciones disponibles')
    expect(list.querySelectorAll('[data-swatch]')).toHaveLength(2)
    expect([...list.querySelectorAll('[data-sf-sr-only]')].map((n) => n.textContent)).toEqual(['Uva', 'Sandía'])
    expect(container.querySelector('[data-sf-card-more]')?.textContent).toBe('+1 más')
  })

  it('options that cannot be drawn (sizes) show no thumbnails; the price says "Desde" for a range', () => {
    const sizes = base({ options: [{ name: 'Talla', values: ['M', 'L'] }], variants: [variant('m', [['Talla', 'M']]), variant('l', [['Talla', 'L']])], price_range: { min: usd('10.00'), max: usd('12.00') } })
    const html = renderToString(<ProductCard product={sizes} href="/x" />)
    expect(html).not.toContain('data-sf-card-swatches')
    expect(html).toContain('Desde')
  })

  it('sale: compare-at struck through; badges and slots render; a store price replaces the default', () => {
    const sale = base({ compare_at_price_range: { min: usd('14.00'), max: usd('14.00') } })
    const html = renderToString(<ProductCard product={sale} href="/x" badges={[{ label: '-20%', tone: 'sale' }]} rating={<b>4.8</b>} />)
    expect(html).toContain('<del')
    expect(html).toContain('-20%')
    expect(html).toContain('<b>4.8</b>')
    expect(renderToString(<ProductCard product={sale} href="/x" price={<em>Mi precio</em>} />)).toContain('Mi precio')
  })

  it('headingLevel keeps the page outline valid', () => {
    expect(renderToString(<ProductCard product={base()} href="/x" headingLevel={2} />)).toContain('<h2')
    expect(renderToString(<ProductCard product={base()} href="/x" />)).toContain('<h3')
  })

  it('no image: a lettered fallback, never a broken box', () => {
    expect(renderToString(<ProductCard product={base({ featured_image: null, images: [] })} href="/x" />)).toContain('data-sf-card-fallback')
  })

  it('has no axe violations (flavors, favorite, badges)', async () => {
    const { container } = render(<ProductCard product={flavors} href="/x" badges={[{ label: 'Nuevo' }]} favorite={<FavoriteButton pressed={false} onToggle={() => {}} name="ARES" />} />)
    expect((await axe.run(container, AXE)).violations).toEqual([])
  })
})

describe('FavoriteButton', () => {
  it('button with aria-pressed and a fixed accessible name; click sends the next state', () => {
    const onToggle = vi.fn()
    const { getByRole, rerender } = render(<FavoriteButton pressed={false} onToggle={onToggle} name="ARES" />)
    const b = getByRole('button', { name: 'Guardar ARES en favoritos' })
    expect(b.getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(b)
    expect(onToggle).toHaveBeenCalledWith(true)
    rerender(<FavoriteButton pressed onToggle={onToggle} name="ARES" />)
    expect(getByRole('button', { name: 'Guardar ARES en favoritos' }).getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(getByRole('button'))
    expect(onToggle).toHaveBeenLastCalledWith(false)
  })
  it('english and no name', () => {
    expect(render(<FavoriteButton pressed={false} onToggle={() => {}} locale="en" />).getByRole('button', { name: 'Save to favorites' })).toBeTruthy()
  })
})

describe('useFavorites', () => {
  const memoryStorage = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  }

  it('empty first (no hydration mismatch), then loads; toggle is optimistic and persists', async () => {
    const storage = memoryStorage()
    storage.setItem('k', JSON.stringify(['a']))
    const adapter = localStorageFavorites('k', storage)
    const { result } = renderHook(() => useFavorites(adapter))
    expect(result.current.ready).toBe(false)
    await waitFor(() => expect(result.current.ready).toBe(true))
    expect(result.current.has('a')).toBe(true)
    await act(async () => {
      expect(await result.current.toggle('b')).toBe(true)
    })
    expect(result.current.ids).toEqual(['a', 'b'])
    expect(JSON.parse(storage.getItem('k')!)).toEqual(['a', 'b'])
    await act(async () => {
      expect(await result.current.toggle('a')).toBe(false)
    })
    expect(JSON.parse(storage.getItem('k')!)).toEqual(['b'])
  })

  it('goes back and reports the error when the adapter fails', async () => {
    const adapter = createFavoritesAdapter({ list: () => ['a'], add: () => Promise.reject(new Error('offline')), remove: () => {} })
    const { result } = renderHook(() => useFavorites(adapter))
    await waitFor(() => expect(result.current.ready).toBe(true))
    await act(async () => {
      expect(await result.current.toggle('z')).toBe(false)
    })
    expect(result.current.has('z')).toBe(false)
    expect((result.current.error as Error).message).toBe('offline')
  })

  it('follows changes made by another tab through subscribe', async () => {
    let ids = ['a']
    let notify = () => {}
    const adapter = createFavoritesAdapter({ list: () => ids, add: () => {}, remove: () => {}, subscribe: (cb) => ((notify = cb), () => {}) })
    const { result } = renderHook(() => useFavorites(adapter))
    await waitFor(() => expect(result.current.ids).toEqual(['a']))
    ids = ['a', 'c']
    act(() => notify())
    await waitFor(() => expect(result.current.ids).toEqual(['a', 'c']))
  })

  it('storage that throws never breaks it (keeps them in memory); corrupt JSON reads as empty', async () => {
    const broken = { getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('denied') } }
    const adapter = localStorageFavorites('k', broken)
    await adapter.add('x')
    expect(adapter.list()).toEqual(['x'])
    expect(localStorageFavorites('k', { getItem: () => '{oops', setItem: () => {} }).list()).toEqual([])
  })

  it('server (no window): an empty list, no throw', () => {
    const adapter = localStorageFavorites('k')
    expect(adapter.list()).toEqual([])
  })
})
