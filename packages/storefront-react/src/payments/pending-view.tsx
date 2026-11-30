import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { CartCost, CartDelivery, Money as MoneyValue, PaymentOutcome } from '@asteby/storefront'
import { Money, type MoneyProps } from '../components.js'
import { useHydrated } from '../use-hydrated.js'
import { PendingButton } from '../ui/pending-button'
import { PaymentChallenge } from './payment-brick.js'
import { formatCountdown, usePendingPaymentWatch, watchesAttempt } from './pending-watch.js'
import { pendingPaymentViewMessages, type PendingPaymentViewMessages } from './pending-view-messages.js'

/**
 * A checkout with an open payment: what the pay page shows INSTEAD of the form. Delivery and total are the frozen ones
 * of the order; nothing here is edited or paid. (The SDK's `PendingPayment` is a different thing: the customer's list.)
 */
export type PendingCheckoutPayment = {
  checkoutId: string
  /** `processing | unconfirmed | requires_action | pending | review` (open) or `succeeded | expired | …` (settled). */
  attempt: string
  /** Checkout status in OPS (`pending` almost always; any other = the store is reviewing it). */
  checkoutStatus?: string | null
  /** What is charged: the checkout total (OPS), never recomputed here. */
  total: MoneyValue
  /** Frozen cost of the order. When its `total` differs from `total` (what is charged) the charge is stated apart. */
  cost?: CartCost
  delivery?: CartDelivery | null
  /** Live cash voucher (`https` only). */
  voucherUrl?: string | null
  /** `false` when OPS did not answer the check: the last saved state is shown. */
  verified?: boolean
  /** Until when the shopper cannot pay again (RFC 3339), as OPS says. */
  payBlockedUntil?: string | null
}

/** What the screen is about. Derived from OPS's attempt and checkout status; nothing is decided here. */
export type PendingPaymentStatus = 'approved' | 'expired' | 'review' | 'voucher' | 'requires_action' | 'awaiting' | 'lost'

const APPROVED = new Set(['succeeded', 'approved', 'paid', 'captured'])
const EXPIRED = new Set(['expired', 'canceled', 'cancelled', 'failed', 'declined', 'voided'])

export function pendingPaymentStatus(p: Pick<PendingCheckoutPayment, 'attempt' | 'checkoutStatus' | 'voucherUrl'>): PendingPaymentStatus {
  if (APPROVED.has(p.attempt)) return 'approved'
  if (EXPIRED.has(p.attempt)) return 'expired'
  if (p.attempt === 'review' || (p.checkoutStatus && p.checkoutStatus !== 'pending')) return 'review'
  if (p.attempt === 'requires_action') return 'requires_action'
  if (p.attempt === 'pending') return p.voucherUrl ? 'voucher' : 'awaiting'
  // processing / unconfirmed: the bank's answer did not arrive; the charge may have been made.
  return 'lost'
}

const STATUS_MESSAGE: Record<PendingPaymentStatus, 'approved' | 'expired' | 'review' | 'voucherLive' | 'requiresAction' | 'awaiting' | 'lost'> = {
  approved: 'approved',
  expired: 'expired',
  review: 'review',
  voucher: 'voucherLive',
  requires_action: 'requiresAction',
  awaiting: 'awaiting',
  lost: 'lost',
}

export type PendingPaymentViewClassNames = Partial<
  Record<'root' | 'main' | 'title' | 'status' | 'watch' | 'stuck' | 'stuckTitle' | 'change' | 'details' | 'actions' | 'primary' | 'secondary' | 'link' | 'aside' | 'charge', string>
>

export type PendingPaymentViewProps = {
  payment: PendingCheckoutPayment
  /** Starts a REAL check (in a shop: re-run the page loader, which asks OPS, which asks the provider). */
  onCheck: () => void
  /** A check is running (revalidation or navigation). */
  checking?: boolean
  /** Bank verification page that can be reopened on request (never opened by itself). */
  challenge?: { url: string } | null
  /** Slot: the in-page resume of the provider's own verification (e.g. Stripe 3DS), above the status. */
  resume?: ReactNode
  /** Slot: notices (an automatic refund, …) below the status. */
  notice?: ReactNode
  /** Slot: the frozen order summary (aside). */
  summary?: ReactNode
  /** Slot: contact link(s). */
  contact?: ReactNode
  /**
   * Slot: the actions that cancel or change THIS attempt (forms to your own route). Shown once the wait is `stuck`, or
   * when `cancelError` is set. Omit it when the SDK cannot cancel the attempt.
   */
  changeActions?: ReactNode
  /** Why the cancel failed (announced as an alert). */
  cancelError?: string | null
  /** GET target of the «Check payment» form: with no JavaScript it reloads the page, which re-checks. */
  verifyAction?: string
  homeHref?: string
  ordersHref?: string
  /** Where a settled-as-expired payment goes to try again. */
  retryHref?: string
  /** Renders a link with the app router (default `<a href>`). */
  renderLink?: (props: { href: string; className?: string; children: ReactNode }) => ReactNode
  locale?: string
  /** Formats every amount of the screen (total, charge). Default: `<Money>` with `moneyFormat`. */
  renderAmount?: (money: MoneyValue) => ReactNode
  /** Options of the default `<Money>` (e.g. `{ currencyDisplay: 'international' }` for `MX$`). Ignored with `renderAmount`. */
  moneyFormat?: Pick<MoneyProps, 'currencyDisplay' | 'homeCurrency' | 'withoutTrailingZeros'>
  messages?: Partial<PendingPaymentViewMessages>
  /** `HH:mm` of the shopper's clock for `payBlockedUntil` (default `Intl`, browser zone, only after hydrating). */
  formatTime?: (iso: string) => string
  classNames?: PendingPaymentViewClassNames
  /** Test hooks for the watch. */
  watchOptions?: Pick<Parameters<typeof usePendingPaymentWatch>[0], 'graceMs' | 'slowMs' | 'delaysMs' | 'now' | 'storage'>
}

const sameMoney = (a: MoneyValue, b: MoneyValue) => a.currency_code === b.currency_code && Number(a.amount) === Number(b.amount)

const join = (...c: Array<string | undefined>) => c.filter(Boolean).join(' ') || undefined

/**
 * «Payment to confirm» screen on top of `usePendingPaymentWatch` and `PaymentChallenge`: it never leaves the shopper at a
 * dead end and never starts a second charge.
 * - confirming: the real state is re-read by itself (never while the tab is hidden) and by hand with «Check payment», which
 *   never spins forever;
 * - stuck (after the grace period): why the shopper cannot pay again yet, until when, and the ways out (reopen the bank
 *   page, keep waiting, change or cancel through `changeActions`); focus moves to that title once;
 * - approved / expired / review: a settled statement, no watch.
 * Every text comes from `messages` (es / en defaults); layout, links, forms and amounts come from the caller. Headless:
 * dress it with `classNames`. Without JavaScript the «Check payment» form is a GET to `verifyAction`.
 */
export function PendingPaymentView({
  payment,
  onCheck,
  checking = false,
  challenge = null,
  resume,
  notice,
  summary,
  contact,
  changeActions,
  cancelError = null,
  verifyAction,
  homeHref,
  ordersHref,
  retryHref,
  renderLink,
  locale,
  renderAmount,
  moneyFormat,
  messages,
  formatTime,
  classNames = {},
  watchOptions,
}: PendingPaymentViewProps) {
  const m = pendingPaymentViewMessages(locale, messages)
  const ids = useId()
  const stuckId = `${ids}-stuck`
  const changeId = `${ids}-change`
  const status = pendingPaymentStatus(payment)
  const settled = status === 'approved' || status === 'expired'
  const watched = !settled && watchesAttempt({ attempt: payment.attempt, checkoutStatus: payment.checkoutStatus, voucherUrl: payment.voucherUrl })
  const watch = usePendingPaymentWatch({ key: payment.checkoutId, enabled: watched, check: onCheck, checking, ...watchOptions })
  const stuck = watched && watch.phase === 'stuck'
  const [reopened, setReopened] = useState(false)
  const stuckRef = useRef<HTMLHeadingElement>(null)
  const wasStuck = useRef(false)
  // The options appear: focus goes to their title (once) so a screen-reader user knows there are ways out.
  useEffect(() => {
    if (stuck && !wasStuck.current) stuckRef.current?.focus({ preventScroll: true })
    wasStuck.current = stuck
  }, [stuck])

  // Until when the shopper cannot pay again: the time is the browser's, so only after hydrating.
  const hydrated = useHydrated()
  const blockedAt = hydrated && payment.payBlockedUntil ? (formatTime ?? ((iso: string) => new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(new Date(iso))))(payment.payBlockedUntil) : ''
  const blockedText = payment.payBlockedUntil && hydrated && Date.parse(payment.payBlockedUntil) > Date.now() ? (blockedAt ? m.blockedUntil(blockedAt) : m.blockedNoTime) : null

  const canReopen = Boolean(challenge) && !resume
  const challengeOutcome: PaymentOutcome | null = challenge
    ? ({ kind: 'challenge', message: '', decline_code: null, retryable: false, redirect_url: null, challenge: { url: challenge.url, creq: null }, voucher: null, attempts_left: null, next_step: null } satisfies PaymentOutcome)
    : null
  const amount = (money: MoneyValue) => (renderAmount ? renderAmount(money) : <Money data={money} locale={locale} {...moneyFormat} />)
  const link = (href: string, label: string, className?: string) => (renderLink ? renderLink({ href, className: join(classNames.link, className), children: label }) : <a href={href} className={join(classNames.link, className)}>{label}</a>)
  const onVerify = (e: FormEvent) => {
    e.preventDefault()
    watch.checkNow()
  }
  const closeChallenge = () => {
    setReopened(false)
    watch.checkNow()
  }
  const delivery = payment.delivery?.title ?? payment.delivery?.carrier ?? null
  const statusText = m[STATUS_MESSAGE[status]]
  const title = status === 'approved' ? m.titleApproved : status === 'expired' ? m.titleExpired : m.title
  const chargeNote = payment.cost && !sameMoney(payment.total, payment.cost.total)

  return (
    <div className={classNames.root} data-sf-pending-payment="" data-status={status} data-phase={stuck ? 'stuck' : 'confirming'}>
      <div className={classNames.main}>
        <h1 className={classNames.title}>{title}</h1>
        <p role="status" className={classNames.status} data-sf-pending-status="">
          {statusText}
        </p>
        {notice}
        {resume}
        {payment.verified === false ? <p className={classNames.watch}>{m.notVerified}</p> : null}
        {watched ? (
          // Only the state is announced (live region); the countdown stays apart so it is not read every second.
          <p className={classNames.watch} data-sf-pending-watch="">
            <span aria-live="polite">{watch.slow ? m.slow : watch.busy || (checking && watch.nextCheckInMs === null) ? m.checkingNow : watch.nextCheckInMs === null && hydrated && document.visibilityState === 'hidden' ? m.hiddenTab : m.autoCheck}</span>
            {!watch.slow && !watch.busy && watch.nextCheckInMs !== null ? <span> {m.nextCheck(formatCountdown(watch.nextCheckInMs))}</span> : null}
          </p>
        ) : watch.slow ? (
          <p className={classNames.watch} aria-live="polite">
            {m.slow}
          </p>
        ) : null}
        {stuck ? (
          <section className={classNames.stuck} aria-labelledby={stuckId} data-sf-pending-stuck="">
            <h2 id={stuckId} ref={stuckRef} tabIndex={-1} className={classNames.stuckTitle}>
              {status === 'requires_action' ? m.stuckTitle : m.optionsTitle}
            </h2>
            <p>{status === 'requires_action' ? m.stuckBody : m.stuckLost}</p>
            {blockedText ? <p data-sf-pay-blocked-until="">{blockedText}</p> : null}
            <p>{m.stuckRelease}</p>
            {canReopen ? <p>{m.reopenHint}</p> : null}
            <div className={classNames.actions}>
              {canReopen ? (
                <button type="button" className={join(classNames.primary)} onClick={() => setReopened(true)} data-sf-reopen-challenge="">
                  {m.reopen}
                </button>
              ) : null}
              <button type="button" className={join(classNames.secondary)} onClick={() => watch.checkNow()} data-sf-keep-waiting="">
                {m.keepWaiting}
              </button>
              {homeHref ? link(homeHref, m.keepShopping) : null}
            </div>
            <p>{m.waitingNote}</p>
          </section>
        ) : null}
        {(stuck || cancelError) && changeActions ? (
          <section className={classNames.change} aria-labelledby={changeId} data-sf-pending-change="">
            <h2 id={changeId}>{m.changeTitle}</h2>
            <p>{m.changeBody}</p>
            {cancelError ? (
              <p role="alert" data-sf-cancel-error="">
                {cancelError}
              </p>
            ) : null}
            <div className={classNames.actions}>{changeActions}</div>
          </section>
        ) : null}
        {reopened && challengeOutcome ? (
          <PaymentChallenge
            outcome={challengeOutcome}
            locale={locale}
            onCancel={closeChallenge}
            escapeAfterMs={0}
            messages={{ 'challenge.escape': m.reopenClose, 'challenge.escape_hint': m.reopenCloseHint }}
          />
        ) : null}
        <dl className={classNames.details}>
          {delivery ? (
            <div>
              <dt>{m.delivery}</dt>
              <dd>{delivery}</dd>
            </div>
          ) : null}
          <div>
            <dt>{m.orderTotal}</dt>
            <dd data-sf-pending-total="">
              {amount(payment.total)}
            </dd>
          </div>
        </dl>
        <div className={classNames.actions}>
          {payment.voucherUrl ? (
            <a href={payment.voucherUrl} target="_blank" rel="noopener noreferrer" className={join(classNames.primary)}>
              {m.viewVoucher}
            </a>
          ) : null}
          {!settled ? (
            // GET: works without JavaScript (the page re-checks with OPS). With JavaScript the same read happens without
            // navigating, with a time limit, so the button never spins forever.
            <form method="get" action={verifyAction} onSubmit={onVerify}>
              <PendingButton type="submit" className={join(classNames.primary)} pending={watch.busy} kind="load" pendingLabel={m.verifying} locale={locale} data-sf-verify-payment="">
                {m.verify}
              </PendingButton>
            </form>
          ) : null}
          {status === 'expired' && retryHref ? link(retryHref, m.retry, classNames.primary) : null}
          {ordersHref ? link(ordersHref, m.viewOrders, classNames.secondary) : null}
          {contact}
        </div>
      </div>
      {summary || chargeNote ? (
        <aside className={classNames.aside} aria-label={m.yourOrder}>
          {summary}
          {chargeNote ? (
            <p className={classNames.charge} data-sf-pending-charge="">
              {m.chargeAmount} {amount(payment.total)}
            </p>
          ) : null}
        </aside>
      ) : null}
    </div>
  )
}
