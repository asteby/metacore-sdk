// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { StorefrontError, type Cart, type StorefrontClient } from '@asteby/storefront'
import { CartProvider, readCartCookie, StorefrontProvider } from '../index.js'
import {
  CartMismatchAlert,
  DestinationAnalytics,
  DestinationCartProvider,
  DestinationProvider,
  PaymentBlockAlert,
  destinationAnalytics,
  destinationAnalyticsScript,
  destinationCartCookieName,
  serializeDestinationChoice,
  useCurrency,
  useDestinationAnalytics,
  useDestinationCart,
  usePaymentBlock,
  type DestinationCart,
} from './index.js'
import { dest, profile, twoCountries } from './test-fixtures.js'

afterEach(() => {
  cleanup()
  for (const n of ['sf_cart', 'sf_cart.us']) document.cookie = `${n}=; Max-Age=0; Path=/`
  delete (window as unknown as Record<string, unknown>).dataLayer
})

const money = (amount: string, currency_code: string) => ({ amount, currency_code })
function cartOf(currency: string, lines: { variant: string; qty: number }[] = [{ variant: 'v1', qty: 2 }]): Cart {
  const total = money('100.00', currency)
  return {
    id: 'cart_1',
    currency_code: currency,
    total_quantity: lines.reduce((n, l) => n + l.qty, 0),
    lines: lines.map((l, i) => ({ id: `l${i}`, quantity: l.qty, merchandise: { id: l.variant, product: { handle: 'p', title: 'P', featured_image: null } }, cost: { total, unit: total, compare_at_unit: null } })),
    cost: { subtotal: total, total },
  } as unknown as Cart
}

describe('destinationCartCookieName', () => {
  const p = twoCountries()
  it('keeps sf_cart for the default destination and uses sf_cart.<code> for the others', () => {
    expect(destinationCartCookieName(p.destinations[0]!, p)).toBe('sf_cart')
    expect(destinationCartCookieName(p.destinations[1]!, p)).toBe('sf_cart.us')
    expect(destinationCartCookieName(p.destinations[1]!, p, 'cart')).toBe('cart.us')
  })
  it('refuses a code that cannot live in a cookie name (fail closed)', () => {
    expect(() => destinationCartCookieName({ code: 'u s;x' }, p)).toThrow(RangeError)
    expect(() => serializeDestinationChoice('a=b')).toThrow(RangeError)
  })
})

function fakeClient(over: Partial<Record<'create' | 'addLines' | 'get', (...a: never[]) => Promise<Cart | null>>> = {}) {
  const carts = { create: vi.fn(async () => cartOf('USD')), addLines: vi.fn(async () => cartOf('USD')), get: vi.fn(async () => cartOf('USD')), ...over }
  return { client: { carts } as unknown as StorefrontClient, carts }
}

describe('DestinationCartProvider', () => {
  it('writes the cart id in the cookie of its destination, and the default one in plain sf_cart', async () => {
    const p = twoCountries()
    for (const [code, name] of [['us', 'sf_cart.us'], ['mx', 'sf_cart']] as const) {
      const { client } = fakeClient()
      const { unmount } = render(
        <DestinationProvider profile={p} destination={code}>
          <DestinationCartProvider client={client} initialCart={cartOf(code === 'us' ? 'USD' : 'MXN')}>
            <i />
          </DestinationCartProvider>
        </DestinationProvider>,
      )
      await waitFor(() => expect(readCartCookie(name)).toBe('cart_1'))
      expect(readCartCookie(name === 'sf_cart' ? 'sf_cart.us' : 'sf_cart')).toBeNull()
      unmount()
      document.cookie = `${name}=; Max-Age=0; Path=/`
    }
  })
})

let api: DestinationCart
function Probe() {
  api = useDestinationCart()
  return <output data-testid="p">{[api.cookieName, api.mismatch, api.cart.totalQuantity].join('|')}</output>
}

describe('useDestinationCart', () => {
  it('flags cart_market_mismatch (typed) and not another error', async () => {
    const mismatch = new StorefrontError({ status: 409, code: 'cart_market_mismatch', message: 'x' })
    const other = new StorefrontError({ status: 500, code: 'server_error' as never, message: 'y' })
    for (const [err, flagged] of [[mismatch, true], [other, false]] as const) {
      const { client } = fakeClient({ addLines: async () => { throw err } })
      render(
        <DestinationProvider profile={twoCountries()} destination="us">
          <DestinationCartProvider client={client} initialCart={cartOf('MXN')}>
            <Probe />
          </DestinationCartProvider>
        </DestinationProvider>,
      )
      expect(screen.getByTestId('p').textContent).toBe('sf_cart.us|false|2')
      await act(async () => {
        await api.cart.addLines([{ variant_id: 'v9', quantity: 1 }])
      })
      await waitFor(() => expect(screen.getByTestId('p').textContent?.split('|')[1]).toBe(String(flagged)))
      cleanup()
    }
  })

  it('rehome drops the refused cart and re-creates only variants and quantities, reporting what this destination does not sell', async () => {
    const calls: unknown[] = []
    let refuse = true
    const { client } = fakeClient({
      create: (async (input: { lines: unknown[] }) => {
        calls.push(input.lines)
        return cartOf('USD', [{ variant: 'v1', qty: 2 }])
      }) as never,
      addLines: (async (_id: string, lines: { variant_id: string }[]) => {
        if (refuse) {
          refuse = false
          throw new StorefrontError({ status: 409, code: 'cart_market_mismatch', message: 'mismatch' })
        }
        calls.push(lines)
        if (lines[0]!.variant_id === 'v2') throw new StorefrontError({ status: 422, code: 'not_available_in_market', message: 'no' })
        return cartOf('USD', [{ variant: 'v1', qty: 2 }, { variant: 'v3', qty: 1 }])
      }) as never,
    })
    const onRehomed = vi.fn()
    const { container } = render(
      <DestinationProvider profile={twoCountries()} destination="us" locale="es-US">
        <DestinationCartProvider client={client} initialCart={cartOf('MXN', [{ variant: 'v1', qty: 2 }, { variant: 'v2', qty: 1 }, { variant: 'v3', qty: 1 }])}>
          <Probe />
          <CartMismatchAlert onRehomed={onRehomed} />
        </DestinationCartProvider>
      </DestinationProvider>,
    )
    expect(document.querySelector('[data-sf-destination-cart-alert]')).toBeNull()
    await act(async () => {
      await api.cart.addLines([{ variant_id: 'v1', quantity: 1 }])
    })
    expect(await screen.findByText('Tu carrito pertenece a otro destino y no se puede usar aquí.')).toBeTruthy()
    const violations = (await axe.run(container, { rules: { region: { enabled: false } } })).violations
    expect(violations).toEqual([])
    calls.length = 0
    fireEvent.click(screen.getByRole('button', { name: 'Pasar mis productos a United States' }))
    await waitFor(() => expect(onRehomed).toHaveBeenCalled())
    const result = onRehomed.mock.calls[0]![0]
    // No prices travel: every call carries just variant_id + quantity.
    expect(JSON.stringify(calls)).not.toMatch(/amount|currency|cost/)
    expect(result.skipped).toEqual([{ variant_id: 'v2', quantity: 1 }])
    expect(result.moved.map((l: { variant_id: string }) => l.variant_id)).toEqual(['v1', 'v3'])
    expect(await screen.findByText('1 producto no está disponible en United States y no se pasó.')).toBeTruthy()
  })

  it('a mismatch while hydrating (no cart loaded) offers no rehome: there is nothing to move', async () => {
    document.cookie = 'sf_cart.us=cart_old; Path=/'
    const { client } = fakeClient({
      get: (async () => {
        throw new StorefrontError({ status: 409, code: 'cart_market_mismatch', message: 'mismatch' })
      }) as never,
    })
    render(
      <DestinationProvider profile={twoCountries()} destination="us" locale="es-US">
        <DestinationCartProvider client={client}>
          <Probe />
          <CartMismatchAlert />
        </DestinationCartProvider>
      </DestinationProvider>,
    )
    expect(await screen.findByText('Tu carrito pertenece a otro destino y no se puede usar aquí.')).toBeTruthy()
    expect(api.canRehome).toBe(false)
    expect(screen.queryByRole('button', { name: /Pasar mis productos/ })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Quedarme aquí' }))
    await waitFor(() => expect(document.querySelector('[data-sf-destination-cart-alert]')).toBeNull())
  })

  it('switchNotice says how many pieces stay in the current destination, plural-aware and without prices', () => {
    function N() {
      const c = useDestinationCart()
      return <output data-testid="n">{c.switchNotice({ name: 'Otro' }) ?? 'none'}</output>
    }
    const { client } = fakeClient()
    const mount = (quantity: number, locale: string) =>
      render(
        <DestinationProvider profile={twoCountries()} destination="mx" locale={locale}>
          <CartProvider client={client} initialCart={quantity ? cartOf('MXN', [{ variant: 'v1', qty: quantity }]) : null} cookie={false}>
            <N />
          </CartProvider>
        </DestinationProvider>,
      )
    mount(1, 'es-MX')
    expect(screen.getByTestId('n').textContent).toMatch(/^Tienes 1 pieza en México\./)
    cleanup()
    mount(4, 'es-MX')
    expect(screen.getByTestId('n').textContent).toMatch(/^Tienes 4 piezas en México\./)
    cleanup()
    mount(0, 'es-MX')
    expect(screen.getByTestId('n').textContent).toBe('none')
  })
})

describe('currency policy', () => {
  function Cur() {
    const c = useCurrency()
    return (
      <output data-testid="c">
        {[c.locale, c.currency, c.format(money('5', 'MXN')), c.isForeign(money('5', 'MXN')), c.cartCurrencyMismatch].join('|')}
      </output>
    )
  }
  it('formats with the destination locale and the amount currency; flags a cart in another currency (no conversion)', () => {
    const p = twoCountries()
    render(
      <DestinationProvider profile={p} destination="us">
        <CartProvider cookie={false} initialCart={cartOf('USD')}>
          <Cur />
        </CartProvider>
      </DestinationProvider>,
    )
    const [locale, currency, text, foreign, mismatch] = screen.getByTestId('c').textContent!.split('|')
    expect([locale, currency, foreign, mismatch]).toEqual(['en-US', 'USD', 'true', 'false'])
    expect(text).toContain('5.00')
    expect(text).not.toContain('USD')
    cleanup()
    render(
      <DestinationProvider profile={p} destination="us">
        <CartProvider cookie={false} initialCart={cartOf('MXN')}>
          <Cur />
        </CartProvider>
      </DestinationProvider>,
    )
    expect(screen.getByTestId('c').textContent!.endsWith('|true')).toBe(true)
  })

  it('applies the payment block of #1676: other destination, no method, other currency; null when fine', async () => {
    const p = twoCountries()
    const ok = { methods: [{ kind: 'builtin' }], destination: 'us' } as never
    function B({ payment, cart }: { payment: never; cart: Cart }) {
      const block = usePaymentBlock(payment, cart)
      return <PaymentBlockAlert block={block} cart={cart} />
    }
    const run = (payment: unknown, cart: Cart) =>
      renderToString(
        <DestinationProvider profile={p} destination="us" locale="en-US">
          <B payment={payment as never} cart={cart} />
        </DestinationProvider>,
      )
    expect(run(ok, cartOf('USD'))).toBe('')
    expect(run({ methods: [{ kind: 'builtin' }], destination: 'mx' }, cartOf('USD'))).toContain('data-sf-payment-block="destination"')
    expect(run({ methods: [], destination: 'us' }, cartOf('USD'))).toContain('data-sf-payment-block="none"')
    const html = run(ok, cartOf('MXN'))
    expect(html).toContain('data-sf-payment-block="currency"')
    expect(html).toContain('Your cart is in MXN and this destination charges in USD')
  })
})

describe('analytics contract', () => {
  const mx = dest({ code: 'mx', id: 'dst_1', country: 'mx', analytics: { gtm: ['GTM-ABCD123'], ga4: 'G-ABCDEF12' } })
  const us = dest({ code: 'us', id: 'dst_2', country: 'US', currency: 'USD', analytics: { gtm: [], ga4: 'G-ZZZZ9999' } })

  it('carries {destination_id, branch_code, country, currency, locale} and mounts GTM only, never GA4 too', () => {
    const cfg = destinationAnalytics(mx, 'es-MX')
    expect(cfg.context).toEqual({ destination_id: 'dst_1', branch_code: 'mx', country: 'MX', currency: 'MXN', locale: 'es-MX' })
    expect(cfg.gtm).toEqual(['GTM-ABCD123'])
    expect(cfg.ga4).toBeNull()
    const script = destinationAnalyticsScript(cfg)!
    expect(script).toContain('GTM-ABCD123')
    expect(script).toContain('"destination_id":"dst_1"')
    expect(script).not.toContain('G-ABCDEF12')
    expect(script).not.toContain('gtag/js')
  })

  it('mounts GA4 only when there is no container', () => {
    const cfg = destinationAnalytics(us, 'en-US')
    expect(cfg.gtm).toEqual([])
    const script = destinationAnalyticsScript(cfg)!
    expect(script).toContain('gtag/js')
    expect(script).toContain('G-ZZZZ9999')
    expect(script).toContain('"branch_code":"us"')
  })

  it('drops malformed ids (fail closed) and mounts nothing when nothing valid is left', () => {
    const bad = dest({ code: 'x', analytics: { gtm: ["GTM-1');alert(1);('", '</script>'], ga4: 'G-";x' } })
    const cfg = destinationAnalytics(bad)
    expect(cfg.gtm).toEqual([])
    expect(cfg.ga4).toBeNull()
    expect(destinationAnalyticsScript(cfg)).toBeNull()
    expect(() => destinationAnalyticsScript(destinationAnalytics(mx), 'a;b')).toThrow(RangeError)
    const html = renderToString(
      <DestinationProvider profile={profile([bad])} destination="x">
        <DestinationAnalytics />
      </DestinationProvider>,
    )
    expect(html).toBe('')
  })

  it('renders the script with the nonce and escapes values inside the inline script', () => {
    const weird = dest({ code: 'w', id: 'id</script><b>', analytics: { gtm: ['GTM-ABCD123'] } })
    const html = renderToString(
      <DestinationProvider profile={profile([weird])} destination="w">
        <DestinationAnalytics nonce="n0nce" />
      </DestinationProvider>,
    )
    expect(html).toContain('nonce="n0nce"')
    expect(html).not.toContain('</script><b>')
    expect(html).toContain('\\u003c/script>')
  })
})

describe('track() contract per transport', () => {
  const gtmOnly = dest({ code: 'g', id: 'dst_g', country: 'mx', analytics: { gtm: ['GTM-ABCD123'], ga4: 'G-ABCDEF12' } })
  const ga4Only = dest({ code: 'a', id: 'dst_a', country: 'us', currency: 'USD', analytics: { gtm: [], ga4: 'G-ZZZZ9999' } })
  const none = dest({ code: 'n', id: 'dst_n', analytics: { gtm: [], ga4: '' } })
  const fire = (d: ReturnType<typeof dest>, layer?: string) => {
    function T() {
      const { track } = useDestinationAnalytics(layer)
      return <button onClick={() => track('add_to_cart', { value: 3, branch_code: 'spoof' })}>go</button>
    }
    render(
      <DestinationProvider profile={profile([d])} destination={d.code} locale={d.default_locale}>
        <T />
      </DestinationProvider>,
    )
    fireEvent.click(screen.getByText('go'))
    return (window as unknown as Record<string, unknown[] | undefined>)[layer ?? 'dataLayer']
  }
  beforeEach(() => {
    const w = window as unknown as Record<string, unknown>
    delete w.dataLayer
    delete w.customLayer
  })

  it('GA4 only: pushes an arguments object (gtag event, name, params), which is what gtag.js processes', () => {
    const queue = fire(ga4Only)!
    expect(queue).toHaveLength(1)
    const entry = queue[0] as IArguments
    expect(Object.prototype.toString.call(entry)).toBe('[object Arguments]')
    expect(Array.from(entry)).toEqual([
      'event',
      'add_to_cart',
      { value: 3, destination_id: 'dst_a', branch_code: 'a', country: 'US', currency: 'USD', locale: ga4Only.default_locale },
    ])
  })

  it('GTM: pushes a plain object (not arguments), and GA4 is not also sent', () => {
    const queue = fire(gtmOnly)!
    expect(queue).toHaveLength(1)
    expect(Object.prototype.toString.call(queue[0])).toBe('[object Object]')
    expect(queue[0]).toMatchObject({ event: 'add_to_cart', value: 3, branch_code: 'g', destination_id: 'dst_g' })
  })

  it('no valid analytics: does nothing and does not throw', () => {
    expect(() => fire(none)).not.toThrow()
    expect((window as unknown as { dataLayer?: unknown[] }).dataLayer).toBeUndefined()
  })

  it('GA4 loader tells gtag.js a custom layer; the default layer adds nothing', () => {
    const custom = destinationAnalyticsScript(destinationAnalytics(ga4Only), 'customLayer')!
    expect(custom).toContain("'&l='+l")
    expect(custom).toContain('"customLayer"')
    expect(fire(ga4Only, 'customLayer')).toHaveLength(1)
    expect((window as unknown as { dataLayer?: unknown[] }).dataLayer).toBeUndefined()
  })
})

describe('regression: no destination configured', () => {
  it('StorefrontProvider + CartProvider keep sf_cart and need no DestinationProvider', async () => {
    const { client } = fakeClient()
    render(
      <StorefrontProvider client={client}>
        <CartProvider initialCart={cartOf('MXN')}>
          <i />
        </CartProvider>
      </StorefrontProvider>,
    )
    await waitFor(() => expect(readCartCookie()).toBe('cart_1'))
    expect(readCartCookie('sf_cart.mx')).toBeNull()
  })
})
