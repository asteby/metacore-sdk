// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import { afterEach, describe, expect, it } from 'vitest'
import { Accordion, AnnouncementBar, BottomNav, PillTabs, PromoChip, TrustStrip, activeAnnouncements, isActivePath, shopMessages } from './index'

afterEach(cleanup)
const AXE = { iframes: false, rules: { 'color-contrast': { enabled: false } } }
const violations = async (c: HTMLElement) => (await axe.run(c, AXE)).violations

const items = [
  { href: '/', label: 'Inicio', icon: <svg /> },
  { href: '/tienda', label: 'Tienda', icon: <svg /> },
  { href: '/carrito', label: 'Carrito', icon: <svg />, badge: 3, badgeLabel: 'productos' },
]

describe('isActivePath', () => {
  it('prefix by default, `/` exact, query and trailing slash ignored', () => {
    expect(isActivePath('/tienda/proteinas', '/tienda')).toBe(true)
    expect(isActivePath('/tiendas', '/tienda')).toBe(false)
    expect(isActivePath('/tienda', '/')).toBe(false)
    expect(isActivePath('/', '/')).toBe(true)
    expect(isActivePath('/tienda/', '/tienda?x=1')).toBe(true)
    expect(isActivePath('/tienda/x', '/tienda', 'exact')).toBe(false)
    expect(isActivePath('/a', '/zzz', (p) => p === '/a')).toBe(true)
  })
})

describe('BottomNav', () => {
  it('server HTML: labelled nav, aria-current on the section, a reserved spacer and the desktop rule', () => {
    const html = renderToString(<BottomNav items={items} pathname="/tienda/ares" />)
    expect(html).toContain('aria-label="Navegación principal"')
    expect(html).toMatch(/href="\/tienda"[^>]*aria-current="page"|aria-current="page"[^>]*href="\/tienda"/)
    expect(html.match(/aria-current/g)).toHaveLength(1)
    expect(html).toContain('data-sf-bottom-nav-spacer')
    expect(html).toContain('@media (min-width: 48rem)')
  })

  it('is not rendered (nor its spacer) on the routes the store hides it from', () => {
    expect(renderToString(<BottomNav items={items} pathname="/pagar/envio" hideOn={['/pagar']} />)).toBe('')
  })

  it('reserveSpace=false drops the spacer; an unsafe hideFrom is ignored; messages follow the locale', () => {
    const html = renderToString(<BottomNav items={items} pathname="/" reserveSpace={false} hideFrom="x}{y" locale="en" />)
    expect(html).not.toContain('spacer')
    expect(html).not.toContain('<style')
    expect(html).toContain('Main navigation')
  })

  it('counter is read with its meaning and hidden at 0', () => {
    const { container } = render(<BottomNav items={[...items.slice(0, 2), { ...items[2]!, badge: 0 }]} pathname="/" />)
    expect(container.querySelector('[data-sf-bottom-nav-badge]')).toBeNull()
    cleanup()
    const r = render(<BottomNav items={items} pathname="/" />)
    expect(r.container.querySelector('[data-sf-sr-only]')?.textContent).toBe('3 productos')
  })

  it('renderLink gets the aria-current and class', () => {
    const html = renderToString(<BottomNav items={items} pathname="/" renderLink={(it, p) => <a data-x href={it.href} aria-current={p['aria-current']}>{p.children}</a>} />)
    expect(html).toContain('data-x')
    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
  })

  it('has no axe violations', async () => {
    const { container } = render(<BottomNav items={items} pathname="/tienda" />)
    expect(await violations(container)).toEqual([])
  })
})

describe('Accordion', () => {
  const acc = [
    { id: 'a', title: 'Envíos', content: <p>Rápido</p>, defaultOpen: true },
    { id: 'b', title: 'Devoluciones', content: <p>30 días</p> },
  ]
  it('is native details: content in the server HTML, open from the start, no JavaScript needed', () => {
    const html = renderToString(<Accordion items={acc} />)
    expect(html).toContain('<details')
    expect(html).toContain('30 días')
    expect(html.match(/<details[^>]* open/g)).toHaveLength(1)
  })
  it('exclusive groups the details with the same native name', () => {
    const { container } = render(<Accordion items={acc} exclusive />)
    const names = [...container.querySelectorAll('details')].map((d) => d.getAttribute('name'))
    expect(names[0]).toBeTruthy()
    expect(names[0]).toBe(names[1])
    expect(render(<Accordion items={acc} />).container.querySelector('details')?.hasAttribute('name')).toBe(false)
  })
  it('has no axe violations', async () => {
    const { container } = render(<Accordion items={acc} />)
    expect(await violations(container)).toEqual([])
  })
})

describe('PillTabs', () => {
  const tabs = [
    { key: 'all', label: 'Todos', href: '/tienda' },
    { key: 'prot', label: 'Proteínas', href: '/tienda/proteinas', count: 12 },
  ]
  it('links with aria-current on the current one, in the server HTML', () => {
    const html = renderToString(<PillTabs items={tabs} current="prot" label="Categorías" />)
    expect(html).toContain('aria-label="Categorías"')
    expect(html.match(/aria-current="page"/g)).toHaveLength(1)
    expect(html).toContain('href="/tienda/proteinas"')
    expect(html).toContain('>12<')
  })
  it('has no axe violations (both variants)', async () => {
    for (const variant of ['pill', 'segmented'] as const) {
      const { container } = render(<PillTabs items={tabs} current="all" label="Categorías" variant={variant} />)
      expect(await violations(container)).toEqual([])
      cleanup()
    }
  })
})

describe('TrustStrip and PromoChip', () => {
  it('TrustStrip is a plain list with the caller words only', async () => {
    const { container } = render(<TrustStrip items={[{ label: 'Pureza' }, { label: 'Calidad', description: 'Lote a lote', icon: <svg /> }]} label="Por qué comprar" />)
    expect(container.querySelectorAll('li')).toHaveLength(2)
    expect(await violations(container)).toEqual([])
    expect(renderToString(<TrustStrip items={[]} />)).toBe('')
  })
  it('PromoChip: text + figure, a link only with href, tone from props', async () => {
    const plain = renderToString(<PromoChip value="-20%">Black Friday</PromoChip>)
    expect(plain).toContain('Black Friday')
    expect(plain).not.toContain('<a')
    const { container } = render(<PromoChip href="/ofertas" tone="sale" value="-20%">Black Friday</PromoChip>)
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/ofertas')
    expect(container.querySelector('[data-tone="sale"]')).not.toBeNull()
    expect(await violations(container)).toEqual([])
  })
})

describe('AnnouncementBar windows', () => {
  const NOW = Date.parse('2026-11-30T12:00:00Z')
  const list = [
    { title: 'Always', url: '/' },
    { title: 'Ended', url: '/', ends_at: '2026-11-30T11:59:59Z' },
    { title: 'Ends later', url: '/', ends_at: '2026-12-01T00:00:00Z' },
    { title: 'Not yet', url: '/', starts_at: '2026-12-01T00:00:00Z' },
    { title: 'Bad date', url: '/', ends_at: 'not-a-date' },
  ]
  it('activeAnnouncements keeps what is inside its window; a bad date never hides', () => {
    expect(activeAnnouncements(list, NOW).map((i) => i.title)).toEqual(['Always', 'Ends later', 'Bad date'])
    expect(activeAnnouncements(list, new Date(NOW)).length).toBe(3)
  })
  it('the bar renders nothing when every message ended, and the server HTML never shows an expired one', () => {
    expect(renderToString(<AnnouncementBar items={[list[1]!]} label="x" now={NOW} />)).toBe('')
    expect(renderToString(<AnnouncementBar items={list} label="x" now={NOW} />)).not.toContain('Ended')
  })
})

describe('shopMessages', () => {
  it('es by default, en by locale, overridable', () => {
    expect(shopMessages()['toast.undo']).toBe('Deshacer')
    expect(shopMessages('en-US')['toast.undo']).toBe('Undo')
    expect(shopMessages('es', { 'toast.undo': 'Revertir' })['toast.undo']).toBe('Revertir')
  })
})
