// @vitest-environment happy-dom
//
// ProductTile (imageAspect, code, footer), ProductTileSkeletonGrid (fill) y el
// Pagination independiente de TanStack.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import * as till from './index'
import { Button } from '../primitives/button'
import { TooltipProvider } from '../primitives/tooltip'
import { DataTableBulkActions } from '../data-table/bulk-actions'
import { MasterDetailShell } from './master-detail-shell'
import { PRODUCT_TILE_LAYOUTS, ProductTile } from './product-tile'
import { ProductTileSkeletonGrid } from './product-tile-skeleton'
import { Pagination } from '../data-table/pagination'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let root: Root | null = null
let host: HTMLDivElement | null = null
afterEach(() => {
  act(() => root?.unmount())
  host?.remove()
  root = null
  host = null
})
function mount(node: React.ReactNode) {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() => root!.render(node))
  return host
}

describe('ProductTile', () => {
  it('usa 4 / 3 por defecto y respeta imageAspect', () => {
    const a = mount(<ProductTile title='P' price='$1' imageUrl='x.png' />)
    expect((a.querySelector('[style*="aspect-ratio"]') as HTMLElement).style.aspectRatio).toBe('4 / 3')
    act(() => root?.unmount())
    const b = mount(<ProductTile title='P' price='$1' imageAspect='1 / 1' />)
    expect((b.querySelector('[style*="aspect-ratio"]') as HTMLElement).style.aspectRatio).toBe('1 / 1')
  })
  it('muestra código y footer solo cuando se pasan', () => {
    const a = mount(<ProductTile title='P' price='$1' code='SKU-1' footer='12 en stock' />)
    expect(a.textContent).toContain('SKU-1')
    expect(a.textContent).toContain('12 en stock')
    act(() => root?.unmount())
    const b = mount(<ProductTile title='P' price='$1' />)
    expect(b.textContent).not.toContain('SKU-1')
  })
})

describe('ProductTile layout', () => {
  const html = (node: React.ReactNode) => {
    const out = mount(node).innerHTML
    act(() => root?.unmount())
    host?.remove()
    return out
  }

  it('./till (reexportado por la raíz) exporta PRODUCT_TILE_LAYOUTS para la detección de los addons', () => {
    expect(till.PRODUCT_TILE_LAYOUTS).toBe(PRODUCT_TILE_LAYOUTS)
    expect([...PRODUCT_TILE_LAYOUTS]).toEqual(['card', 'compact', 'row'])
  })

  it('sin layout es la tarjeta de siempre', () => {
    const base = html(<ProductTile title='P' price='$1' imageUrl='x.png' badge='B' code='C' />)
    expect(html(<ProductTile layout='card' title='P' price='$1' imageUrl='x.png' badge='B' code='C' />)).toBe(base)
    expect(base).not.toContain('data-layout')
    // Without an image the card keeps its box with the placeholder icon.
    const empty = mount(<ProductTile title='P' price='$1' />)
    expect(empty.querySelector('[style*="aspect-ratio"] svg')).not.toBeNull()
    expect(empty.querySelector('[data-slot=card]')!.className).toContain('active:scale-[0.98]')
    expect(empty.querySelector('[data-slot=card] > div:last-child')!.className).toContain('p-2.5')
  })

  it('compact: imagen 1 / 1 salvo imageAspect y sin caja cuando no hay imagen', () => {
    const ratio = (el: HTMLElement) => (el.querySelector('[style*="aspect-ratio"]') as HTMLElement | null)?.style.aspectRatio
    expect(ratio(mount(<ProductTile layout='compact' title='P' price='$1' imageUrl='x.png' />))).toBe('1 / 1')
    act(() => root?.unmount())
    expect(ratio(mount(<ProductTile layout='compact' title='P' price='$1' imageUrl='x.png' imageAspect='5 / 2' />))).toBe('5 / 2')
    act(() => root?.unmount())
    const onClick = vi.fn()
    const el = mount(<ProductTile layout='compact' title='P' price='$1' imageAspect='5 / 2' badge='Agotado' onClick={onClick} />)
    expect(ratio(el)).toBeUndefined()
    expect(el.querySelector('img, svg')).toBeNull()
    expect(el.textContent).toContain('Agotado')
    act(() => (el.querySelector('[data-slot=card]') as HTMLElement).click())
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('row: 56px, miniatura de 44px solo con imagen', () => {
    const el = mount(<ProductTile layout='row' title='P' price='$1' code='SKU' footer='3 en stock' badge='Nuevo' />)
    expect(el.querySelector('img, svg, [style*="aspect-ratio"]')).toBeNull()
    expect((el.querySelector('[data-slot=card]') as HTMLElement).style.minHeight).toBe('56px')
    for (const text of ['SKU', '3 en stock', 'Nuevo', '$1']) expect(el.textContent).toContain(text)
    act(() => root?.unmount())
    const img = mount(<ProductTile layout='row' title='P' price='$1' imageUrl='x.png' />).querySelector('img')!
    expect([img.style.width, img.style.height]).toEqual(['44px', '44px'])
  })

  it('row: trailing es hermano del área clicable y no dispara onClick', () => {
    const onClick = vi.fn()
    const onAdd = vi.fn()
    const el = mount(<ProductTile layout='row' title='P' price='$1' onClick={onClick} trailing={<button onClick={onAdd}>+</button>} />)
    const action = el.querySelector('[role=button]') as HTMLElement
    const add = el.querySelector('button')!
    expect(action.contains(add)).toBe(false)
    expect(add.parentElement!.className).toContain('[&_button]:min-h-11')
    act(() => add.click())
    act(() => void add.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(onAdd).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
    act(() => action.click())
    act(() => void action.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })))
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('row disabled no responde al clic; trailing sigue activo', () => {
    const onClick = vi.fn()
    const onRemove = vi.fn()
    const el = mount(<ProductTile layout='row' disabled title='P' price='$1' onClick={onClick} trailing={<button onClick={onRemove}>-</button>} />)
    const action = el.querySelector('[role=button]') as HTMLElement
    act(() => action.click())
    act(() => el.querySelector('button')!.click())
    expect(onClick).not.toHaveBeenCalled()
    expect(onRemove).toHaveBeenCalledTimes(1)
    expect(action.getAttribute('aria-disabled')).toBe('true')
  })
})

describe('MasterDetailShell en teléfono', () => {
  it('el detalle tapa con una superficie opaca y deja inerte el listado', () => {
    const shell = (open: boolean) => (
      <MasterDetailShell isMobile mobileDetailOpen={open} master={<button>lista</button>} detail='detalle' />
    )
    const el = mount(shell(true))
    expect(el.querySelector('[data-surface=cover]')!.textContent).toContain('detalle')
    const master = Array.from(el.querySelectorAll('button')).find((b) => b.textContent === 'lista')!.parentElement!
    expect(master.hasAttribute('inert')).toBe(true)
    act(() => root!.render(shell(false)))
    expect(master.hasAttribute('inert')).toBe(false)
    expect(el.querySelector('[data-surface=cover]')).toBeNull()
  })
})

describe('DataTableBulkActions', () => {
  it('es opaca y en teléfono cabe en el ancho y respeta el área segura', () => {
    const table = {
      getFilteredSelectedRowModel: () => ({ rows: [{}, {}] }),
      resetRowSelection: () => {},
    } as unknown as React.ComponentProps<typeof DataTableBulkActions>['table']
    mount(
      <TooltipProvider>
        <DataTableBulkActions table={table} entityName='producto'>
          <Button>Borrar</Button>
        </DataTableBulkActions>
      </TooltipProvider>,
    )
    const bar = document.querySelector('[role=toolbar]') as HTMLElement
    expect(bar.className).toContain('max-md:inset-x-2')
    expect(bar.className).toContain('safe-area-inset-bottom')
    const surface = bar.querySelector('[data-surface=cover]')!
    // Frosted: translucent with blur, and out of the theme's opaque rule.
    expect(surface.className).toMatch(/bg-background\/60 backdrop-blur-lg/)
    expect(surface.hasAttribute('data-glass')).toBe(true)
    expect(surface.classList.contains('max-md:flex-wrap')).toBe(true)
  })
})

describe('ProductTileSkeletonGrid', () => {
  it('layout: row en una columna sin caja de imagen; compact con caja 1 / 1', () => {
    const a = mount(<ProductTileSkeletonGrid layout='row' count={3} />)
    expect(a.firstElementChild!.className).toContain('grid-cols-1')
    expect(a.querySelector('[style*="aspect-ratio"]')).toBeNull()
    expect((a.firstElementChild!.firstElementChild as HTMLElement).style.minHeight).toBe('56px')
    act(() => root?.unmount())
    const b = mount(<ProductTileSkeletonGrid layout='compact' count={3} />)
    expect((b.querySelector('[style*="aspect-ratio"]') as HTMLElement).style.aspectRatio).toBe('1 / 1')
  })
  it('count por defecto 10; con fill sobredibuja y recorta al alto del área', () => {
    const a = mount(<ProductTileSkeletonGrid />)
    expect(a.querySelector('[data-fill]')).toBeNull()
    expect(a.firstElementChild!.children.length).toBe(10)
    act(() => root?.unmount())
    const b = mount(<ProductTileSkeletonGrid fill imageAspect='1 / 1' />)
    const grid = b.querySelector('[data-fill="true"]') as HTMLElement
    expect(grid.children.length).toBe(40)
    expect(grid.className).toContain('h-full')
    expect(grid.className).toContain('overflow-hidden')
  })
})

describe('Pagination', () => {
  it('navega sin TanStack y deshabilita los extremos', () => {
    const onPage = vi.fn()
    const el = mount(<Pagination page={1} pageCount={3} onPageChange={onPage} />)
    const buttons = Array.from(el.querySelectorAll('button')) as HTMLButtonElement[]
    // primero y anterior deshabilitados; siguiente y último habilitados
    expect(buttons[0].disabled).toBe(true)
    expect(buttons[1].disabled).toBe(true)
    const next = buttons[buttons.length - 2]
    expect(next.disabled).toBe(false)
    act(() => next.click())
    expect(onPage).toHaveBeenCalledWith(2)
    act(() => buttons[buttons.length - 1].click())
    expect(onPage).toHaveBeenCalledWith(3)
  })
  it('sin onPageSizeChange no pinta el selector de filas', () => {
    const el = mount(<Pagination page={2} pageCount={5} onPageChange={() => {}} />)
    expect(el.textContent).not.toContain('rows_per_page')
  })
})
