// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Product, ProductOption, ProductVariant } from '@asteby/storefront'
import { VariantSelectorUI, pickVariantFor, planOptionPresentation } from './variant-selector'
import type { ProductOptionState } from '../variants.js'

afterEach(cleanup)
const AXE = { iframes: false, rules: { 'color-contrast': { enabled: false } } }

const money = { amount: '10.00', currency_code: 'MXN' }
function variant(id: string, opts: Record<string, string>, over: Partial<ProductVariant> = {}): ProductVariant {
  return {
    id,
    sku: id,
    title: id,
    selected_options: Object.entries(opts).map(([name, value]) => ({ name, value })),
    price: money,
    compare_at_price: null,
    available_for_sale: true,
    quantity_available: 5,
    image: null,
    barcode: null,
    ...over,
  } as ProductVariant
}
const sold = { available_for_sale: false, quantity_available: 0, availability: { status: 'out_of_stock', quantity: 0 } } as Partial<ProductVariant>
const pre = { availability: { status: 'preorder', quantity: null } } as Partial<ProductVariant>
type P = Pick<Product, 'options' | 'variants'> & { id: string }
const product = (options: ProductOption[], variants: ProductVariant[]): P => ({ id: 'p1', options, variants })

const colorProduct = product(
  [{ name: 'Color', values: ['Rojo', 'Azul', 'Negro'] }],
  [variant('r', { Color: 'Rojo' }), variant('a', { Color: 'Azul' }, sold), variant('n', { Color: 'Negro' }, pre)],
)
const withPresentation = (presentation: ProductOption['presentation']): P => ({ ...colorProduct, options: [{ ...colorProduct.options[0]!, presentation }] })

describe('presentation per group', () => {
  it('colors without value_details resolve by name and draw swatches; the text stays and the swatch is aria-hidden', () => {
    render(<VariantSelectorUI product={colorProduct} />)
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    expect(radios[0]!.textContent).toContain('Rojo')
    expect(radios[0]!.querySelector('[data-swatch]')!.getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByRole('radiogroup', { name: 'Color' })).toBeTruthy()
  })

  it('value_details drive the kind: color, emoji, image, icon (with renderIcon) and text', () => {
    const names = ['Fresa', 'Vainilla', 'Cacao', 'Menta', 'Natural']
    const p = product(
      [
        {
          name: 'Sabor',
          label: 'Sabor del batido',
          values: names,
          value_details: [
            { value: 'Fresa', label: 'Fresa dulce', kind: 'color', colors: ['#ff4d6d'] },
            { value: 'Vainilla', label: 'Vainilla', kind: 'emoji', emoji: '🍦' },
            { value: 'Cacao', label: 'Cacao', kind: 'image', image: { url: '/c.png', alt: null } },
            { value: 'Menta', label: 'Menta', kind: 'icon', icon: 'leaf' },
            { value: 'Natural', label: 'Natural', kind: 'text' },
          ],
        },
      ],
      names.map((v) => variant(v, { Sabor: v })),
    )
    const { container } = render(<VariantSelectorUI product={p} renderIcon={(n) => <i data-icon={n} />} />)
    expect(screen.getByRole('radiogroup', { name: 'Sabor del batido' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: /Fresa dulce/ })).toBeTruthy()
    expect([...container.querySelectorAll('[role="radio"]')].map((r) => r.getAttribute('data-kind'))).toEqual(['color', 'emoji', 'image', 'icon', 'text'])
    const img = container.querySelector('img')!
    expect(img.getAttribute('loading')).toBe('lazy')
    expect(img.getAttribute('width')).toBe('22')
    expect(container.querySelector('[data-icon="leaf"]')).not.toBeNull()
  })

  it('a forced presentation wins: text hides swatches, dropdown renders a select', () => {
    const { container, rerender } = render(<VariantSelectorUI product={withPresentation('text')} />)
    expect(container.querySelector('[data-swatch]')).toBeNull()
    rerender(<VariantSelectorUI product={withPresentation('dropdown')} />)
    expect(container.querySelector('select')).not.toBeNull()
    expect(screen.queryByRole('radio')).toBeNull()
  })

  it('auto: short texts -> chips; more than 12 or a long label -> dropdown; drawn values stay chips whatever the count', () => {
    const plan = (values: string[]) =>
      planOptionPresentation({
        name: 'O',
        values: values.map((value) => ({ value, selected: false, exists: true, available: true, variant: null, availability: null, search: '' })),
      } as ProductOptionState)
    expect(plan(['S', 'M', 'L']).mode).toBe('chips')
    expect(plan(Array.from({ length: 13 }, (_, i) => `T${i}`)).mode).toBe('dropdown')
    expect(plan(['Corto', 'Una etiqueta muy larga que no cabe en un chip']).mode).toBe('dropdown')
    expect(plan(['Rojo', 'Azul', 'Verde', 'Negro', 'Blanco', 'Gris', 'Rosa', 'Beige', 'Plata', 'Oro', 'Vino', 'Lila', 'Coral', 'Aqua']).mode).toBe('chips')
    // only some values resolve: the group is NOT drawn ("XL" never gets a color)
    expect(plan(['Rojo', 'XL']).visual).toBe('none')
  })

  it('without value_details falls back to the shop catalog', () => {
    const p = product([{ name: 'Sabor', values: ['Fresa', 'Kiwi'] }], [variant('f', { Sabor: 'Fresa' }), variant('k', { Sabor: 'Kiwi' })])
    const fresa = { name: 'Fresa', aliases: [], colors: ['#ff4d6d'], emoji: '🍓' }
    const { container } = render(<VariantSelectorUI product={p} swatches={[fresa]} />)
    expect(container.querySelector('[data-swatch]')).toBeNull()
    cleanup()
    const r = render(<VariantSelectorUI product={p} swatches={[fresa, { name: 'Kiwi', aliases: [], colors: [], emoji: '🥝' }]} />)
    expect(r.container.querySelectorAll('[data-swatch][data-kind="emoji"]')).toHaveLength(2)
  })

  it('groups and values follow position', () => {
    const p = product(
      [
        { name: 'Talla', values: ['S', 'M'], position: 2 },
        {
          name: 'Color',
          values: ['Rojo', 'Azul'],
          position: 1,
          value_details: [
            { value: 'Rojo', label: 'Rojo', kind: 'color', colors: ['#f00'], position: 2 },
            { value: 'Azul', label: 'Azul', kind: 'color', colors: ['#00f'], position: 1 },
          ],
        },
      ],
      [variant('1', { Talla: 'S', Color: 'Rojo' }), variant('2', { Talla: 'M', Color: 'Azul' })],
    )
    render(<VariantSelectorUI product={p} />)
    const legends = screen.getAllByRole('radiogroup').map((g) => document.getElementById(g.getAttribute('aria-labelledby')!)!.textContent)
    expect(legends).toEqual(['Color', 'Talla'])
    expect(screen.getAllByRole('radio').slice(0, 2).map((r) => r.getAttribute('data-sf-variant-value'))).toEqual(['Azul', 'Rojo'])
  })
})

describe('keyboard, selection and a11y', () => {
  it('roving tabindex: the selected chip is the only tab stop; arrows move and select, Home/End and wrap work', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<VariantSelectorUI product={colorProduct} allowSoldOutSelection onChange={onChange} />)
    const [rojo, azul, negro] = screen.getAllByRole('radio') as HTMLElement[]
    expect(rojo!.getAttribute('aria-checked')).toBe('true')
    expect([rojo, azul, negro].map((r) => r!.tabIndex)).toEqual([0, -1, -1])
    rojo!.focus()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(azul)
    expect(azul!.getAttribute('aria-checked')).toBe('true')
    await user.keyboard('{End}')
    expect(document.activeElement).toBe(negro)
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(rojo)
    await user.keyboard('{ArrowLeft}')
    expect(document.activeElement).toBe(negro)
    await user.keyboard('{Home}')
    expect(document.activeElement).toBe(rojo)
    expect(onChange).toHaveBeenCalled()
  })

  it('arrows skip sold-out values; a sold-out chip is aria-disabled, announces "agotado" and ignores clicks', async () => {
    const user = userEvent.setup()
    render(<VariantSelectorUI product={colorProduct} />)
    const [rojo, azul, negro] = screen.getAllByRole('radio') as HTMLElement[]
    expect(azul!.getAttribute('aria-disabled')).toBe('true')
    expect(azul!.textContent).toContain('agotado')
    expect(azul!.querySelector('s')).not.toBeNull()
    rojo!.focus()
    await user.keyboard('{ArrowRight}')
    expect(document.activeElement).toBe(negro)
    await user.click(azul!)
    expect(azul!.getAttribute('aria-checked')).toBe('false')
  })

  it('preorder keeps its visible tag and stays selectable', async () => {
    const user = userEvent.setup()
    render(<VariantSelectorUI product={colorProduct} />)
    const negro = screen.getByRole('radio', { name: /Negro/ })
    expect(negro.textContent).toContain('preventa')
    expect(negro.getAttribute('aria-disabled')).toBeNull()
    await user.click(negro)
    expect(negro.getAttribute('aria-checked')).toBe('true')
  })

  it('English locale and availability message overrides', () => {
    render(<VariantSelectorUI product={colorProduct} locale="en-US" availabilityMessages={{ 'option.preorder': 'coming soon' }} />)
    expect(screen.getByRole('radio', { name: /Azul/ }).textContent).toContain('sold out')
    expect(screen.getByRole('radio', { name: /Negro/ }).textContent).toContain('coming soon')
  })

  it('has no axe violations (chips with swatches, and dropdown)', async () => {
    const { container, rerender } = render(<VariantSelectorUI product={colorProduct} />)
    expect((await axe.run(container, AXE)).violations).toEqual([])
    rerender(<VariantSelectorUI product={withPresentation('dropdown')} />)
    await act(async () => {})
    expect((await axe.run(container, AXE)).violations).toEqual([])
  })

  it('swatchLabels="hidden" keeps the text for screen readers and a title', () => {
    render(<VariantSelectorUI product={colorProduct} swatchLabels="hidden" />)
    const rojo = screen.getByRole('radio', { name: /Rojo/ })
    expect(rojo.getAttribute('data-label')).toBe('hidden')
    expect(rojo.getAttribute('title')).toBe('Rojo')
    expect(rojo.textContent).toContain('Rojo')
  })

  it('dropdown: choosing from the select changes the variant', () => {
    const onChange = vi.fn()
    const many = Array.from({ length: 13 }, (_, i) => `T${i}`)
    const p = product([{ name: 'Talla', values: many }], many.map((t, i) => variant(`v${i}`, { Talla: t })))
    const { container } = render(<VariantSelectorUI product={p} onChange={onChange} />)
    const select = container.querySelector('select')!
    select.value = 'T5'
    fireEvent.change(select)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'v5' }), { Talla: 'T5' })
  })
})

describe('sparse matrix', () => {
  // Rojo exists in S and M; Azul only in L. Choosing Azul while on Rojo/S must land on Azul/L.
  const sparse = product(
    [
      { name: 'Color', values: ['Rojo', 'Azul'], presentation: 'text' },
      { name: 'Talla', values: ['S', 'M', 'L'] },
    ],
    [variant('rs', { Color: 'Rojo', Talla: 'S' }), variant('rm', { Color: 'Rojo', Talla: 'M' }), variant('al', { Color: 'Azul', Talla: 'L' })],
  )

  it('pickVariantFor: exact first, else the closest, sellable first, null when nothing has the value', () => {
    expect(pickVariantFor(sparse, { Color: 'Rojo', Talla: 'S' }, 'Talla', 'M')!.id).toBe('rm')
    expect(pickVariantFor(sparse, { Color: 'Rojo', Talla: 'S' }, 'Color', 'Azul')!.id).toBe('al')
    expect(pickVariantFor(sparse, {}, 'Talla', 'XL')).toBeNull()
    const twin = product(
      [
        { name: 'C', values: ['a', 'b'] },
        { name: 'T', values: ['x', 'y'] },
      ],
      [variant('1', { C: 'a', T: 'x' }, sold), variant('2', { C: 'a', T: 'y' }), variant('3', { C: 'b', T: 'x' })],
    )
    expect(pickVariantFor(twin, { C: 'b', T: 'y' }, 'C', 'a')!.id).toBe('2')
  })

  it('clicking a value with no exact variant jumps to the first valid one and fires onChange once', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<VariantSelectorUI product={sparse} onChange={onChange} />)
    expect(screen.getByRole('radio', { name: 'Rojo' }).getAttribute('aria-checked')).toBe('true')
    await user.click(screen.getByRole('radio', { name: 'Azul' }))
    expect(screen.getByRole('radio', { name: 'Azul' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'L' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'S' }).getAttribute('aria-checked')).toBe('false')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'al' }), { Color: 'Azul', Talla: 'L' })
  })

  it('a value no variant offers is aria-disabled and announced unavailable', () => {
    const p = product([{ name: 'Talla', values: ['S', 'XL'] }], [variant('s', { Talla: 'S' })])
    render(<VariantSelectorUI product={p} />)
    const xl = screen.getByRole('radio', { name: /XL/ })
    expect(xl.getAttribute('aria-disabled')).toBe('true')
    expect(xl.textContent).toContain('no disponible')
  })
})

describe('SSR and links', () => {
  it('SSR: the radiogroup arrives with the selected chip checked, no JS needed', () => {
    const html = renderToString(<VariantSelectorUI product={colorProduct} />)
    expect(html).toContain('role="radiogroup"')
    expect(html).toContain('aria-checked="true"')
    expect(html).toContain('aria-hidden="true"')
    expect(html).toMatchSnapshot()
  })

  it('renderLink: selectable values render the store link with href; non-selectable ones stay buttons', () => {
    const html = renderToString(
      <VariantSelectorUI
        product={colorProduct}
        searchParams="?utm=1"
        renderLink={({ href, props, children }) => (
          <a href={href} {...props}>
            {children}
          </a>
        )}
      />,
    )
    const host = document.createElement('div')
    host.innerHTML = html
    expect([...host.querySelectorAll('a[role="radio"]')].map((a) => a.getAttribute('href'))).toEqual(['?utm=1&Color=Rojo', '?utm=1&Color=Negro'])
    expect(host.querySelector('button[role="radio"][aria-disabled="true"]')!.textContent).toContain('Azul')
  })

  it('hrefFor builds ?variante=id links', () => {
    const html = renderToString(
      <VariantSelectorUI
        product={colorProduct}
        hrefFor={(v) => `?variante=${v.id}`}
        renderLink={({ href, props, children }) => (
          <a href={href} {...props}>
            {children}
          </a>
        )}
      />,
    )
    expect(html).toContain('href="?variante=r"')
  })

  it('prefers in_stock/low_stock over preorder/backorder in initialSelection and pickVariantFor, falling back when none is in stock', () => {
    const p = product(
      [{ name: 'Color', values: ['Negro', 'Rojo'] }],
      [variant('n', { Color: 'Negro' }, pre), variant('r', { Color: 'Rojo' })],
    )
    render(<VariantSelectorUI product={p} />)
    expect(screen.getByRole('radio', { name: /Rojo/ }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: /Negro/ }).getAttribute('aria-checked')).toBe('false')
    cleanup()

    // Fallback to preorder when no in-stock variant exists
    const preorderOnly = product(
      [{ name: 'Color', values: ['Azul', 'Negro'] }],
      [variant('a', { Color: 'Azul' }, sold), variant('n', { Color: 'Negro' }, pre)],
    )
    render(<VariantSelectorUI product={preorderOnly} />)
    expect(screen.getByRole('radio', { name: /Negro/ }).getAttribute('aria-checked')).toBe('true')

    // pickVariantFor prefers in-stock over preorder on equal option-match score
    const sparse = product(
      [
        { name: 'Color', values: ['Rojo', 'Verde'] },
        { name: 'Talla', values: ['S', 'M', 'L'] },
      ],
      [
        variant('v-pre', { Color: 'Verde', Talla: 'S' }, pre),
        variant('v-stock', { Color: 'Verde', Talla: 'L' }),
        variant('v-cur', { Color: 'Rojo', Talla: 'M' }),
      ],
    )
    expect(pickVariantFor(sparse, { Color: 'Rojo', Talla: 'M' }, 'Color', 'Verde')?.id).toBe('v-stock')
  })
})
