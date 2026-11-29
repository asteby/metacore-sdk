// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PendingPaymentView, pendingPaymentStatus, type PendingCheckoutPayment } from './pending-view'
import { pendingPaymentViewMessages } from './pending-view-messages'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const base: PendingCheckoutPayment = {
  checkoutId: 'chk_1',
  attempt: 'processing',
  checkoutStatus: 'pending',
  total: { amount: '100.00', currency_code: 'USD' },
  verified: true,
}
const AXE = { rules: { 'color-contrast': { enabled: false } } }
const memory = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}
let clock = 1_000_000
const now = () => clock

beforeEach(() => {
  vi.useFakeTimers()
  clock = 1_000_000
  vi.setSystemTime(clock)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const view = (over: Partial<Parameters<typeof PendingPaymentView>[0]> = {}) => (
  <PendingPaymentView payment={base} onCheck={() => {}} locale="en-US" watchOptions={{ now, storage: memory() }} {...over} />
)
const tick = (ms: number) =>
  act(() => {
    clock += ms
    vi.advanceTimersByTime(ms)
  })

describe('pendingPaymentStatus', () => {
  it.each([
    [{ attempt: 'succeeded' }, 'approved'],
    [{ attempt: 'approved' }, 'approved'],
    [{ attempt: 'expired' }, 'expired'],
    [{ attempt: 'failed' }, 'expired'],
    [{ attempt: 'review' }, 'review'],
    [{ attempt: 'processing', checkoutStatus: 'under_review' }, 'review'],
    [{ attempt: 'requires_action' }, 'requires_action'],
    [{ attempt: 'pending', voucherUrl: 'https://v.test/x' }, 'voucher'],
    [{ attempt: 'pending' }, 'awaiting'],
    [{ attempt: 'unconfirmed' }, 'lost'],
    [{ attempt: 'processing', checkoutStatus: 'pending' }, 'lost'],
  ])('%j -> %s', (p, expected) => {
    expect(pendingPaymentStatus(p as never)).toBe(expected)
  })
})

describe('PendingPaymentView: pending', () => {
  it('SSR: server HTML has the message, the total and the no-JS verify form, with no countdown or clock text', () => {
    const html = renderToString(<PendingPaymentView payment={{ ...base, payBlockedUntil: '2099-01-01T10:00:00Z' }} onCheck={() => {}} locale="en-US" verifyAction="/pay" />)
    expect(html).toContain('data-status="lost"')
    expect(html).toContain('do not pay again')
    expect(html).toContain('$100.00')
    expect(html).toContain('<form action="/pay" method="get"')
    expect(html).not.toMatch(/Next check|pay again before|resume when/)
  })

  it('checks by itself and shows the countdown outside the live region', () => {
    const onCheck = vi.fn()
    const { container } = render(view({ onCheck }))
    tick(1000)
    const watch = container.querySelector('[data-sf-pending-watch]')!
    expect(watch.querySelector('[aria-live]')?.textContent).toBe('We check the status for you.')
    expect(watch.textContent).toMatch(/Next check in 0:0\d/)
    tick(5000)
    expect(onCheck).toHaveBeenCalledTimes(1)
  })

  it('manual check calls onCheck without a navigation', () => {
    const onCheck = vi.fn()
    const { container } = render(view({ onCheck }))
    const submit = vi.fn()
    container.querySelector('form')!.addEventListener('submit', submit)
    fireEvent.click(container.querySelector('[data-sf-verify-payment]')!)
    expect(onCheck).toHaveBeenCalledTimes(1)
    expect(submit.mock.calls[0]![0].defaultPrevented).toBe(true)
  })

  it('stays in the confirming phase before the grace period (no options)', () => {
    const { container } = render(view())
    tick(100_000)
    expect(container.querySelector('[data-sf-pending-stuck]')).toBeNull()
    expect(container.querySelector('[data-phase=confirming]')).not.toBeNull()
  })
})

describe('PendingPaymentView: expired wait (stuck)', () => {
  it('shows the ways out, focuses their title once, and keeps waiting without a new charge', () => {
    const onCheck = vi.fn()
    const { container } = render(
      view({
        onCheck,
        homeHref: '/',
        ordersHref: '/orders',
        changeActions: <button data-testid="cancel">Cancel attempt</button>,
        payment: { ...base, payBlockedUntil: new Date(clock + 600_000).toISOString() },
      }),
    )
    tick(151_000)
    const stuck = container.querySelector('[data-sf-pending-stuck]')!
    expect(stuck).not.toBeNull()
    expect(container.querySelector('[data-phase=stuck]')).not.toBeNull()
    expect(document.activeElement?.id).toBe('sf-pending-stuck-title')
    expect(stuck.textContent).toContain('you cannot pay again')
    expect(container.querySelector('[data-sf-pay-blocked-until]')?.textContent).toMatch(/not be able to pay again before/)
    expect(container.querySelector('[data-sf-pending-change]')).not.toBeNull()
    expect(container.querySelector('a[href="/"]')?.textContent).toBe('Keep browsing the store')
    expect(container.querySelector('a[href="/orders"]')?.textContent).toBe('View my orders')
    onCheck.mockClear()
    fireEvent.click(container.querySelector('[data-sf-keep-waiting]')!)
    expect(onCheck).toHaveBeenCalledTimes(1)
  })

  it('without changeActions there is no change section, and a cancel error shows as an alert', () => {
    const { container, rerender } = render(view())
    tick(151_000)
    expect(container.querySelector('[data-sf-pending-change]')).toBeNull()
    rerender(view({ changeActions: <i />, cancelError: 'Could not cancel' }))
    expect(container.querySelector('[role=alert]')?.textContent).toBe('Could not cancel')
  })

  it('requires_action: reopening the bank page is offered on request, and closing it re-checks', () => {
    const onCheck = vi.fn()
    const { container } = render(view({ onCheck, payment: { ...base, attempt: 'requires_action' }, challenge: { url: 'https://acs.test/c' } }))
    tick(151_000)
    expect(container.querySelector('dialog')).toBeNull()
    fireEvent.click(container.querySelector('[data-sf-reopen-challenge]')!)
    tick(10)
    const dlg = container.ownerDocument.querySelector('dialog[data-sf-challenge]')!
    expect(dlg).not.toBeNull()
    expect(dlg.querySelector('[data-sf-challenge-escape] button')?.textContent).toBe('Close and keep waiting')
    onCheck.mockClear()
    fireEvent.click(dlg.querySelector('[data-sf-challenge-escape] button')!)
    expect(onCheck).toHaveBeenCalledTimes(1)
    expect(container.ownerDocument.querySelector('dialog[data-sf-challenge]')).toBeNull()
  })

  it('does not offer the reopen when the provider resumes in the page', () => {
    const { container } = render(view({ payment: { ...base, attempt: 'requires_action' }, challenge: { url: 'https://acs.test/c' }, resume: <div data-resume /> }))
    tick(151_000)
    expect(container.querySelector('[data-resume]')).not.toBeNull()
    expect(container.querySelector('[data-sf-reopen-challenge]')).toBeNull()
  })
})

describe('PendingPaymentView: approved and expired attempts', () => {
  it('approved: statement, no watch, no verify form, no check', () => {
    const onCheck = vi.fn()
    const { container } = render(view({ onCheck, payment: { ...base, attempt: 'succeeded' }, ordersHref: '/orders' }))
    tick(200_000)
    expect(container.querySelector('[data-sf-pending-status]')?.textContent).toBe('Your payment was approved.')
    expect(container.querySelector('[data-sf-pending-watch]')).toBeNull()
    expect(container.querySelector('form')).toBeNull()
    expect(container.querySelector('[data-sf-pending-stuck]')).toBeNull()
    expect(onCheck).not.toHaveBeenCalled()
    expect(container.querySelector('a[href="/orders"]')).not.toBeNull()
  })

  it('expired: statement and a way to pay again, no watch', () => {
    const onCheck = vi.fn()
    const { container } = render(view({ onCheck, payment: { ...base, attempt: 'expired' }, retryHref: '/pay' }))
    tick(200_000)
    expect(container.querySelector('[data-status=expired]')).not.toBeNull()
    expect(container.querySelector('a[href="/pay"]')?.textContent).toBe('Pay again')
    expect(container.querySelector('form')).toBeNull()
    expect(onCheck).not.toHaveBeenCalled()
  })

  it('a live voucher is shown and not watched', () => {
    const onCheck = vi.fn()
    const { container } = render(view({ onCheck, payment: { ...base, attempt: 'pending', voucherUrl: 'https://v.test/x' } }))
    tick(200_000)
    expect(container.querySelector('a[href="https://v.test/x"]')?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(container.querySelector('[data-sf-pending-watch]')).toBeNull()
    expect(onCheck).not.toHaveBeenCalled()
  })

  it('a checkout the store is reviewing is not watched either', () => {
    const { container } = render(view({ payment: { ...base, checkoutStatus: 'under_review' } }))
    expect(container.querySelector('[data-status=review]')).not.toBeNull()
    expect(container.querySelector('[data-sf-pending-watch]')).toBeNull()
  })
})

describe('PendingPaymentView: texts and slots', () => {
  it('has no fixed text: messages replace every string and locale picks the defaults', () => {
    const { container } = render(view({ messages: { title: 'T!', lost: 'L!', verify: 'V!', orderTotal: 'Tot' } }))
    expect(container.textContent).toContain('T!')
    expect(container.textContent).toContain('L!')
    expect(container.querySelector('[data-sf-verify-payment]')?.textContent).toBe('V!')
    expect(container.textContent).toContain('Tot')
    const es = renderToString(<PendingPaymentView payment={base} onCheck={() => {}} locale="es-MX" />)
    expect(es).toContain(pendingPaymentViewMessages('es').title)
    expect(es).not.toContain('We are confirming')
  })

  it('renders the slots and uses renderLink', () => {
    const { container } = render(
      view({
        summary: <div data-summary />,
        notice: <div data-notice />,
        contact: <span data-contact />,
        ordersHref: '/orders',
        renderLink: ({ href, className, children }) => (
          <a data-router href={href} className={className}>
            {children}
          </a>
        ),
      }),
    )
    expect(container.querySelector('aside [data-summary]')).not.toBeNull()
    expect(container.querySelector('[data-notice]')).not.toBeNull()
    expect(container.querySelector('[data-contact]')).not.toBeNull()
    expect(container.querySelector('a[data-router][href="/orders"]')).not.toBeNull()
  })

  it('has no accessibility violations (confirming and stuck)', async () => {
    const { container } = render(view({ homeHref: '/', ordersHref: '/orders', changeActions: <button type="button">Cancel</button> }))
    tick(151_000)
    vi.useRealTimers()
    const r = await axe.run(container, AXE)
    expect(r.violations).toEqual([])
  })
})
