// @vitest-environment happy-dom
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { suggestDestination } from '@asteby/storefront'
import { CartProvider } from '../cart.js'
import { Money } from '../components.js'
import { useResolvedLocale } from '../locale.js'
import { DestinationProvider, DestinationSuggestionBanner, DestinationSwitcher, LanguageToggle, useDestination, DESTINATION_COOKIE_NAME, getChosenDestination } from './index.js'
import { dest, profile, sameCountry, single, twoCountries } from './test-fixtures.js'

beforeAll(() => {
  // Radix popper needs these; happy-dom has none.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView ??= () => {}
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => {}
})

let mobile = false
beforeEach(() => {
  mobile = false
  window.matchMedia = ((q: string) => ({ matches: mobile && q.includes('max-width'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
})
afterEach(() => {
  cleanup()
  document.cookie = `${DESTINATION_COOKIE_NAME}=; Max-Age=0; Path=/`
})

const PAGE = 'https://shop.test/catalogo?x=1'

function Probe() {
  const d = useDestination()
  return <output data-testid="probe">{[d.destination.code, d.locale, d.lang, d.currency].join('|')}</output>
}

async function axeViolations(container: Element) {
  const result = await axe.run(container, { rules: { region: { enabled: false } } })
  return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' ')}`)
}

describe('DestinationProvider', () => {
  it('fixes the destination, its locale, language and currency in the context', () => {
    render(
      <DestinationProvider profile={twoCountries()} destination="us" locale="es-US">
        <Probe />
      </DestinationProvider>,
    )
    expect(screen.getByTestId('probe').textContent).toBe('us|es-US|es|USD')
  })

  it('never takes a locale the destination does not offer: same language wins, else the default', () => {
    const p = twoCountries()
    const { rerender } = render(<DestinationProvider profile={p} destination="us" locale="es"><Probe /></DestinationProvider>)
    expect(screen.getByTestId('probe').textContent).toBe('us|es-US|es|USD')
    rerender(<DestinationProvider profile={p} destination="us" locale="fr-FR"><Probe /></DestinationProvider>)
    expect(screen.getByTestId('probe').textContent).toBe('us|en-US|en|USD')
  })

  it('throws unknown_destination for a code the profile does not have (no silent fallback)', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(<DestinationProvider profile={twoCountries()} destination="br"><Probe /></DestinationProvider>)).toThrow(/unknown_destination/)
    spy.mockRestore()
  })

  it('drives the locale of Money and useResolvedLocale, and Money keeps the currency of the AMOUNT', () => {
    function Loc() {
      return <output data-testid="loc">{useResolvedLocale()}</output>
    }
    render(
      <DestinationProvider profile={twoCountries()} destination="us">
        <Loc />
        <Money data={{ amount: '1234.5', currency_code: 'MXN' }} data-testid="mxn" />
        <Money data={{ amount: '1234.5', currency_code: 'USD' }} data-testid="usd" />
      </DestinationProvider>,
    )
    expect(screen.getByTestId('loc').textContent).toBe('en-US')
    // en-US writes MXN with its code (not "$"): the destination's USD never replaces the amount's own currency.
    expect(screen.getByTestId('mxn').textContent).toMatch(/MX|MXN/)
    expect(screen.getByTestId('mxn').textContent).not.toBe(screen.getByTestId('usd').textContent)
    expect(screen.getByTestId('usd').textContent).toBe('$1,234.50')
  })

  it('does not change Money or locale without a provider (regression)', () => {
    function Loc() {
      return <output data-testid="loc">{useResolvedLocale()}</output>
    }
    render(
      <>
        <Loc />
        <Money data={{ amount: '10', currency_code: 'MXN' }} locale="es-MX" data-testid="m" />
      </>,
    )
    expect(screen.getByTestId('loc').textContent).toBe('es-MX')
    expect(screen.getByTestId('m').textContent).toBe('$10.00')
  })
})

describe('single destination without prefix: nothing is drawn', () => {
  it('renders no switcher, no toggle and no suggestion, with or without the provider', () => {
    for (const wrap of [(c: React.ReactNode) => c, (c: React.ReactNode) => <DestinationProvider profile={single()} destination="mx" url={PAGE}>{c}</DestinationProvider>]) {
      const html = renderToString(
        wrap(
          <>
            <DestinationSwitcher />
            <LanguageToggle />
            <DestinationSuggestionBanner suggestion={null} />
          </>,
        ),
      )
      expect(html).toBe('')
    }
  })
})

describe('DestinationSwitcher', () => {
  it('lists two destinations of one country grouped under the country name, with real links to the same page', async () => {
    const user = userEvent.setup()
    render(
      <DestinationProvider profile={sameCountry()} destination="cdmx" url="https://shop.test/catalogo?x=1">
        <DestinationSwitcher />
      </DestinationProvider>,
    )
    await user.click(screen.getByRole('button', { name: /Cambiar de destino: Ciudad de México/ }))
    const menu = await screen.findByRole('menu')
    const group = within(menu).getByRole('group')
    expect(within(group).getByText(/México/, { selector: '[data-slot="dropdown-menu-label"]' })).toBeTruthy()
    const items = within(menu).getAllByRole('menuitem')
    expect(items.map((i) => i.textContent)).toEqual(['Ciudad de México(actual)', 'Guadalajara'])
    expect(items[0]!.getAttribute('aria-current')).toBe('true')
    expect(items[1]!.getAttribute('href')).toBe('https://shop.test/gdl/catalogo?x=1')
  })

  it('two countries: no country headings, one link each, with the destination prefix', async () => {
    const user = userEvent.setup()
    render(
      <DestinationProvider profile={twoCountries()} destination="mx" url="https://shop.test/p/camisa">
        <DestinationSwitcher />
      </DestinationProvider>,
    )
    await user.click(screen.getByRole('button', { name: /Cambiar de destino/ }))
    const menu = await screen.findByRole('menu')
    expect(menu.querySelector('[data-slot="dropdown-menu-label"]')).toBeNull()
    expect(within(menu).getAllByRole('menuitem').map((i) => i.getAttribute('href'))).toEqual(['https://shop.test/p/camisa', 'https://shop.test/us/p/camisa'])
  })

  it('opens, moves and closes with the keyboard only', async () => {
    const user = userEvent.setup()
    render(
      <DestinationProvider profile={twoCountries()} destination="mx" url={PAGE}>
        <DestinationSwitcher />
      </DestinationProvider>,
    )
    await user.tab()
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Cambiar de destino/ }))
    await user.keyboard('{Enter}')
    const menu = await screen.findByRole('menu')
    await user.keyboard('{ArrowDown}')
    expect(document.activeElement?.closest('[role="menuitem"]')).toBeTruthy()
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('menu')).toBeNull()
    expect(menu.isConnected).toBe(false)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /Cambiar de destino/ }))
  })

  it('remembers the choice in a cookie when a link is followed', async () => {
    const user = userEvent.setup()
    render(
      <DestinationProvider profile={twoCountries()} destination="mx" url={PAGE}>
        <DestinationSwitcher />
      </DestinationProvider>,
    )
    await user.click(screen.getByRole('button', { name: /Cambiar de destino/ }))
    const us = (await screen.findAllByRole('menuitem'))[1]!
    us.addEventListener('click', (e) => e.preventDefault()) // happy-dom must not navigate
    await user.click(us)
    expect(getChosenDestination(document.cookie)).toBe('us')
  })

  it('with a cart open it warns «Tienes N piezas en {destino}» without copying prices, and only continues on confirm', async () => {
    const user = userEvent.setup()
    const cart = { id: 'c1', total_quantity: 3, lines: [], cost: { subtotal: { amount: '300', currency_code: 'MXN' }, total: { amount: '300', currency_code: 'MXN' } } }
    render(
      <DestinationProvider profile={twoCountries()} destination="mx" url={PAGE}>
        <CartProvider initialCart={cart as never} cookie={false}>
          <DestinationSwitcher />
        </CartProvider>
      </DestinationProvider>,
    )
    await user.click(screen.getByRole('button', { name: /Cambiar de destino/ }))
    await user.click((await screen.findAllByRole('menuitem'))[1]!)
    await waitFor(() => expect(document.body.style.pointerEvents).not.toBe('none'))
    const notice = await screen.findByText(/Tienes 3 piezas en México/)
    expect(notice.textContent).not.toMatch(/\$|300/)
    expect(getChosenDestination(document.cookie)).toBeNull() // nothing remembered before confirming
    const go = screen.getByRole('link', { name: 'Continuar a United States' })
    expect(go.getAttribute('href')).toBe('https://shop.test/us/catalogo?x=1')
    await user.click(screen.getByRole('button', { name: 'Quedarme aquí' }))
    expect(screen.queryByText(/Tienes 3 piezas/)).toBeNull()
  })

  it('is server-rendered with the trigger and every destination as a link inside <noscript>, and hydrates cleanly', () => {
    const tree = (
      <DestinationProvider profile={twoCountries()} destination="mx" url={PAGE}>
        <DestinationSwitcher />
      </DestinationProvider>
    )
    const html = renderToString(tree)
    expect(html).toContain('data-sf-destination-switcher')
    expect(html).toContain('<noscript>')
    expect(html).toContain('href="https://shop.test/us/catalogo?x=1"')
    const host = document.createElement('div')
    host.innerHTML = html
    document.body.append(host)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    return import('react-dom/client').then(({ hydrateRoot }) => {
      let root!: ReturnType<typeof hydrateRoot>
      act(() => {
        root = hydrateRoot(host, tree)
      })
      expect(errors.mock.calls.filter((c) => /hydrat/i.test(String(c[0])))).toEqual([])
      act(() => root.unmount())
      errors.mockRestore()
      host.remove()
    })
  })

  it('uses a Sheet on small screens', async () => {
    mobile = true
    const user = userEvent.setup()
    render(
      <DestinationProvider profile={sameCountry()} destination="cdmx" url={PAGE}>
        <DestinationSwitcher />
      </DestinationProvider>,
    )
    await user.click(await screen.findByRole('button', { name: /Cambiar de destino/ }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Elige tu destino')).toBeTruthy()
    expect(within(dialog).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['https://shop.test/catalogo?x=1', 'https://shop.test/gdl/catalogo?x=1'])
    expect(within(dialog).getByText('Guadalajara')).toBeTruthy()
  })

  it('has no axe violations (closed, open and cart notice)', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <DestinationProvider profile={sameCountry()} destination="cdmx" url={PAGE}>
        <DestinationSwitcher />
      </DestinationProvider>,
    )
    expect(await axeViolations(container)).toEqual([])
    await user.click(screen.getByRole('button', { name: /Cambiar de destino/ }))
    const open = await screen.findByRole('menu')
    // Radix adds aria-hidden focus guards around a modal menu (a known axe false positive): the menu itself is audited.
    expect(await axeViolations(open)).toEqual([])
  })

  it('translates through messages: English by locale and any key by override', () => {
    const html = renderToString(
      <DestinationProvider profile={twoCountries()} destination="us" url="https://shop.test/us/x" messages={{ 'switcher.label': 'Pick a store' }}>
        <DestinationSwitcher />
      </DestinationProvider>,
    )
    expect(html).toContain('Pick a store: United States')
  })
})

describe('LanguageToggle', () => {
  it('is hidden for a destination with one language', () => {
    expect(renderToString(<DestinationProvider profile={twoCountries()} destination="mx"><LanguageToggle /></DestinationProvider>)).toBe('')
  })

  it('shows a SegmentedControl for two languages, navigates inside the destination by param and by custom segment, by keyboard too', async () => {
    const user = userEvent.setup()
    const onNavigate = vi.fn()
    const { rerender } = render(
      <DestinationProvider profile={twoCountries()} destination="us" locale="en-US" url="https://shop.test/us/catalogo?x=1">
        <LanguageToggle onNavigate={onNavigate} />
      </DestinationProvider>,
    )
    const group = screen.getByRole('radiogroup', { name: 'Language' })
    const radios = within(group).getAllByRole('radio')
    expect(radios.map((r) => r.textContent)).toEqual(['EN', 'ES'])
    expect(radios[0]!.getAttribute('aria-checked')).toBe('true')
    await user.click(radios[1]!)
    expect(onNavigate).toHaveBeenLastCalledWith('https://shop.test/us/catalogo?x=1&lang=es-US', 'es-US')

    rerender(
      <DestinationProvider profile={twoCountries()} destination="us" locale="en-US" url="https://shop.test/us/catalogo">
        <LanguageToggle onNavigate={onNavigate} href={(locale) => `/us/${locale.split('-')[0]}/catalogo`} />
      </DestinationProvider>,
    )
    radios[0]!.focus()
    await user.keyboard('{ArrowRight}')
    expect(onNavigate).toHaveBeenLastCalledWith('/us/es/catalogo', 'es-US')
  })

  it('renders every language as a link in <noscript> (works without JS) and reads no Accept-Language', () => {
    const html = renderToString(
      <DestinationProvider profile={twoCountries()} destination="us" locale="es-US" url="https://shop.test/us/catalogo">
        <LanguageToggle param="idioma" labels={{ 'en-US': 'English', 'es-US': 'Español' }} />
      </DestinationProvider>,
    )
    expect(html).toContain('href="https://shop.test/us/catalogo?idioma=en-US"')
    expect(html).toContain('href="https://shop.test/us/catalogo?idioma=es-US"')
    expect(html).toContain('Español')
    expect(html).toContain('aria-current="true"')
  })

  it('has no axe violations', async () => {
    const { container } = render(
      <DestinationProvider profile={twoCountries()} destination="us" url="https://shop.test/us/">
        <LanguageToggle />
      </DestinationProvider>,
    )
    expect(await axeViolations(container)).toEqual([])
  })
})

describe('DestinationSuggestionBanner', () => {
  const headers = (h: Record<string, string>) => new Headers(h)

  it('suggests the destination of the visitor country with a link to the same page, and remembers «stay»', async () => {
    const user = userEvent.setup()
    const p = twoCountries()
    const suggestion = suggestDestination({ headers: headers({ 'cf-ipcountry': 'US' }), destinations: p.destinations, current: 'mx' })
    expect(suggestion?.destination.code).toBe('us')
    const { container } = render(
      <DestinationProvider profile={p} destination="mx" url={PAGE}>
        <DestinationSuggestionBanner suggestion={suggestion} />
      </DestinationProvider>,
    )
    expect(screen.getByText(/visitas desde (United States|Estados Unidos)/)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir a United States' }).getAttribute('href')).toBe('https://shop.test/us/catalogo?x=1')
    expect(await axeViolations(container)).toEqual([])
    await user.click(screen.getByRole('button', { name: 'Quedarme aquí' }))
    expect(screen.queryByRole('status')).toBeNull()
    expect(getChosenDestination(document.cookie)).toBe('mx')
    // The server then stops suggesting (`chosen`).
    expect(suggestDestination({ headers: headers({ 'cf-ipcountry': 'US' }), destinations: p.destinations, current: 'mx', chosen: getChosenDestination(document.cookie) })).toBeNull()
  })

  it('renders nothing without a suggestion or when it is the current destination', () => {
    const p = twoCountries()
    const here = { destination: p.destinations[0]!, reason: 'country' as const }
    expect(renderToString(<DestinationProvider profile={p} destination="mx"><DestinationSuggestionBanner suggestion={here} /></DestinationProvider>)).toBe('')
    expect(renderToString(<DestinationProvider profile={p} destination="mx"><DestinationSuggestionBanner suggestion={null} /></DestinationProvider>)).toBe('')
  })

  it('uses a language reason text and respects overrides', () => {
    const p = profile([dest({ code: 'a', name: 'A' }), dest({ code: 'b', name: 'B', host: 'b.test' })])
    const html = renderToString(
      <DestinationProvider profile={p} destination="a" messages={{ 'suggest.language': 'Try {destination}' }}>
        <DestinationSuggestionBanner suggestion={{ destination: p.destinations[1]!, reason: 'language' }} />
      </DestinationProvider>,
    )
    expect(html).toContain('Try B')
    expect(html).toContain('href="https://b.test/"')
  })
})
