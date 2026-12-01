// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import { ActiveFilterChips, ListEmptyState, ResultCount, activeFilters, clearFiltersHref } from './index'

afterEach(cleanup)
const AXE = { iframes: false, rules: { 'color-contrast': { enabled: false } } }

const facets = [{ key: 'flavor', values: [{ value: 'choc', label: 'Chocolate' }] }]

describe('activeFilters', () => {
  it('sorting, search text and paging are not filters', () => {
    expect(activeFilters('?orden=newest&q=x', '/mx/buscar', { facets })).toEqual([])
  })

  it('labels from facets and valueLabels; each link removes only its own value; drop params are not carried', () => {
    const r = activeFilters('?q=x&f.flavor=choc&f.tag=fuerza&f.tag=energia&disponible=1&tras=abc', '/mx/c', {
      facets,
      valueLabels: { 'f.tag': { fuerza: 'Fuerza' } },
      flags: [{ param: 'disponible', label: 'Solo disponibles' }],
      drop: ['tras'],
    })
    expect(r.map((f) => f.label)).toEqual(['Chocolate', 'Fuerza', 'energia', 'Solo disponibles'])
    expect(r[0]!.removeHref).toBe('/mx/c?q=x&f.tag=fuerza&f.tag=energia&disponible=1')
    expect(r[1]!.removeHref).toBe('/mx/c?q=x&f.flavor=choc&f.tag=energia&disponible=1')
    expect(r[3]!.removeHref).toBe('/mx/c?q=x&f.flavor=choc&f.tag=fuerza&f.tag=energia')
  })

  it('a flag only counts with its own value; other facet prefixes are supported; no query keeps a clean path', () => {
    expect(activeFilters('?disponible=0', '/c', { flags: [{ param: 'disponible', label: 'x' }] })).toEqual([])
    const r = activeFilters('?filtro_marca=a', '/c', { facetPrefix: 'filtro_', facets: [{ key: 'marca', values: [{ value: 'a', label: 'Marca A' }] }] })
    expect(r).toEqual([{ key: 'filtro_marca', value: 'a', label: 'Marca A', removeHref: '/c' }])
  })

  it('clearFiltersHref removes every filter and keeps sorting and search', () => {
    expect(clearFiltersHref('?q=x&orden=newest&f.flavor=choc&disponible=1&tras=a', '/c', { flags: [{ param: 'disponible', label: '' }], drop: ['tras'] })).toBe('/c?q=x&orden=newest')
  })
})

describe('ActiveFilterChips', () => {
  const filters = activeFilters('?f.flavor=choc&f.tag=a', '/c', { facets })
  it('links (no JS), a named list, accessible remove names; clear-all only from 2 filters', () => {
    const html = renderToString(<ActiveFilterChips filters={filters} clearHref="/c" />)
    expect(html).toContain('aria-label="Filtros activos"')
    expect(html).toContain('aria-label="Quitar filtro: Chocolate"')
    expect(html).toContain('Limpiar todo')
    expect(renderToString(<ActiveFilterChips filters={filters.slice(0, 1)} clearHref="/c" />)).not.toContain('Limpiar todo')
    expect(renderToString(<ActiveFilterChips filters={[]} clearHref="/c" />)).toBe('')
  })
  it('English, custom removeLabel and renderLink', () => {
    const html = renderToString(<ActiveFilterChips filters={filters} clearHref="/c" locale="en" removeLabel={(l) => `x ${l}`} renderLink={(p) => <a data-r href={p.href} aria-label={p['aria-label']}>{p.children}</a>} />)
    expect(html).toContain('Active filters')
    expect(html).toContain('aria-label="x Chocolate"')
    expect(html).toContain('data-r')
  })
  it('has no axe violations', async () => {
    const { container } = render(<ActiveFilterChips filters={filters} clearHref="/c" />)
    expect((await axe.run(container, AXE)).violations).toEqual([])
  })
})

describe('ResultCount', () => {
  it('plural by locale, polite live region, range when the page is partial', () => {
    expect(renderToString(<ResultCount count={1} />)).toContain('1 producto<')
    expect(renderToString(<ResultCount count={24} />)).toContain('24 productos')
    expect(renderToString(<ResultCount count={24} />)).toContain('role="status"')
    expect(renderToString(<ResultCount count={24} total={1200} locale="en-US" />)).toContain('Showing 24 of 1,200')
    expect(renderToString(<ResultCount count={1} locale="en" />)).toContain('1 product<')
  })
  it('messages override the noun', () => {
    expect(renderToString(<ResultCount count={3} messages={{ 'results.other': '{count} llantas' }} />)).toContain('3 llantas')
  })
})

describe('ListEmptyState', () => {
  it('title, hint and the way out come from messages unless overridden', async () => {
    const html = renderToString(<ListEmptyState action={{ href: '/c' }} />)
    expect(html).toContain('No encontramos resultados')
    expect(html).toContain('href="/c"')
    expect(html).toContain('Quitar filtros')
    const { container } = render(<ListEmptyState title="Sin llantas" hint="Prueba otra medida" action={{ href: '/c', label: 'Ver todas' }} />)
    expect(container.textContent).toContain('Sin llantas')
    expect(container.textContent).toContain('Ver todas')
    expect((await axe.run(container, AXE)).violations).toEqual([])
  })
  it('without action there is no link', () => {
    expect(renderToString(<ListEmptyState />)).not.toContain('<a')
  })
})
