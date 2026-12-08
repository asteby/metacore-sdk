import { useMemo, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react'
import { cartShipDate, formatMoney, type Cart, type Money, type PickupOption, type ShippingRate } from '@asteby/storefront'
import { useResolvedLocale } from '../locale.js'
import { BrandMark } from './brand-mark.js'
import { flatRates, recommendRates, type RateTag } from './recommend.js'
import {
  deliveryMessages,
  quoteDeadline,
  quoteNote,
  rateBadges,
  rateCarrier,
  rateEta,
  rateService,
  rateSpeed,
  type DeliveryMessages,
  type RateBadge,
} from './delivery.js'

export type DeliveryOptionsClassNames = Partial<
  Record<
    | 'root'
    | 'option'
    | 'radio'
    | 'mark'
    | 'body'
    | 'title'
    | 'carrier'
    | 'service'
    | 'eta'
    | 'badges'
    | 'badge'
    | 'price'
    | 'free'
    | 'freeBanner'
    | 'note'
    | 'partial'
    | 'skeleton'
    | 'more'
    | 'moreSummary'
    | 'group'
    | 'groupTitle'
    | 'error'
    | 'retry',
    string
  >
>

export type DeliveryOptionsProps = {
  rates: readonly ShippingRate[]
  pickup?: readonly PickupOption[]
  /** Radio group name. Default `delivery_choice`. */
  name?: string
  /** Form value of a rate. Default `rate:<id>`. */
  rateValue?: (rate: ShippingRate) => string
  /** Form value of a pickup branch. Default `pickup:<branch_id>`. */
  pickupValue?: (branch: PickupOption) => string
  /** Uncontrolled preselection. Default: the first rate. `null`: nothing preselected. */
  defaultValue?: string | null
  /** Controlled value (use with `onValueChange`). */
  value?: string
  onValueChange?: (value: string) => void
  /** Some provider did not answer (`DeliveryOptions.partial`): one neutral note above the list. */
  partial?: boolean
  /** The previous quote expired or changed and these rates are fresh: one status note above the list. */
  requoted?: boolean
  /** Rates are being quoted again: skeleton rows (no rates yet) or the current rows dimmed, `aria-busy`. */
  loading?: boolean
  /**
   * The order reaches the free-shipping minimum (`DeliveryOptions.free`, configured by the organization): no carrier
   * selector, just "Free shipping" and the rate is submitted by itself so the buyer goes straight to payment.
   * With pickup branches the plain rows stay (delivery or pickup is still a real choice).
   */
  free?: boolean
  /** Rates just arrived by themselves (auto quote): a polite screen-reader status says how many. */
  announceReady?: boolean
  /** Quote deadline note: `always` (default), only when it is `soon`, or `never`. */
  quoteNote?: 'always' | 'soon' | 'never'
  /** Time zone of the note. Default: the buyer's browser. */
  timeZone?: string
  /** Show the carrier marks. Default true. */
  marks?: boolean
  /** Cheapest / fastest badges. Default true. */
  badges?: boolean
  required?: boolean
  locale?: string
  messages?: Partial<DeliveryMessages>
  renderAmount?: (amount: Money) => ReactNode
  classNames?: DeliveryOptionsClassNames
  /**
   * `list` (default): every rate, as the server orders them. `recommended`: up to `recommendedCount` rates (cheapest,
   * fastest and the best balance, tagged) and the rest under "Show more options (N)", grouped by carrier so the carrier
   * name is not repeated on every row. Repeated services are dropped (the cheapest stays). Works without JavaScript
   * (`<details>`); it opens by itself when the chosen rate is inside. `flat`: ONE plain list like most online shops:
   * every service ordered from the lowest to the highest price, repeated services dropped (the cheapest stays), the
   * cheapest / fastest / recommended tags on the rows that earn them, no `<details>` and no groups. The chosen rate is
   * always listed, and with no explicit default the preselected row is the first one (the cheapest).
   */
  layout?: 'list' | 'recommended' | 'flat'
  /** Rates recommended in `layout="recommended"`. Default 3. */
  recommendedCount?: number
  /**
   * Grouping of the "more options" of `layout="recommended"`: by `carrier` (default) or by `provider` (the integration
   * that quoted the rate; useful when several shipping addons are active). The group name and mark are the ones of the
   * brand catalog; an unknown provider shows its identifier in title case, never an invented logo.
   */
  groupBy?: 'carrier' | 'provider'
  /**
   * The rates could not be quoted (provider down, timeout): one friendly alert instead of the list, with a retry button
   * when `onRetry` is set. `true` uses the default text; a string replaces it.
   */
  error?: boolean | string
  onRetry?: () => void
  /** `data-testid` of every radio. */
  testId?: string
  /** Scheduled ship date (`YYYY-MM-DD` or RFC 3339) for preorder/backorder carts. Combined with carrier transit days. */
  shipsOn?: string | null
  /** Optional cart used to derive `shipsOn` via `cartShipDate(cart)` when `shipsOn` is not passed explicitly. */
  cart?: Pick<Cart, 'lines'> | null
  /** Rows the shop renders before the rates (e.g. "home delivery, rates after the address"). */
  children?: ReactNode
}

const SR_ONLY: CSSProperties = { position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap' }

const useHydrated = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  )

function PickupGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg viewBox="0 0 48 32" width={Math.round(size * 1.5)} height={size} aria-hidden="true" focusable="false" style={{ flex: 'none' }} data-sf-brand-mark="pickup">
      <rect x="0.5" y="0.5" width="47" height="31" rx="5" fill="var(--sf-brand-mark-bg, #E7E9EE)" stroke="var(--sf-brand-mark-ring, rgb(127 127 127 / 0.35))" />
      <path d="M15 13.5 17 9h14l2 4.5M15 13.5h18M15 13.5V23h18v-9.5M21 23v-5h6v5" fill="none" stroke="var(--sf-brand-mark-fg, #2B2F38)" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  )
}

/**
 * The rates and pickup branches of "Delivery" as native radios: carrier mark and commercial name, readable service,
 * arrival time, cheapest / fastest badges, price as the server sends it, and ONE note for the quote deadline in the
 * buyer's time zone. Works without JavaScript (plain radios in the page form); the note appears after hydration in a
 * reserved line, so it never shifts the layout.
 *
 * Wrap it in the shop's own `<fieldset><legend>`. Style it with `classNames` and/or the default sheet
 * `@asteby/storefront-react/checkout.css`.
 */
export function DeliveryOptions(props: DeliveryOptionsProps) {
  const {
    rates,
    pickup = [],
    name = 'delivery_choice',
    rateValue = (r) => `rate:${r.id}`,
    pickupValue = (b) => `pickup:${b.branch_id}`,
    value,
    onValueChange,
    partial = false,
    requoted = false,
    loading = false,
    timeZone,
    marks = true,
    badges: showBadges = true,
    required = true,
    renderAmount,
    classNames: cx = {},
    testId,
    children,
    layout = 'list',
    error,
    onRetry,
    free = false,
    shipsOn: shipsOnProp,
    cart,
  } = props
  const locale = useResolvedLocale(props.locale)
  const effectiveShipsOn = shipsOnProp !== undefined ? shipsOnProp : cart ? cartShipDate(cart) : null
  const m = useMemo(() => deliveryMessages(locale, props.messages), [locale, props.messages])
  const hydrated = useHydrated()
  const badges = useMemo(() => (showBadges ? rateBadges(rates) : new Map<string, RateBadge[]>()), [rates, showBadges])
  const flat = useMemo(
    () => (layout === 'flat' ? flatRates(rates, { count: props.recommendedCount ?? 3, keepId: value ? rates.find((r) => rateValue(r) === value)?.id ?? null : null }) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [layout, rates, props.recommendedCount, value],
  )
  const firstRate = flat ? flat[0]?.rate : rates[0]
  const firstValue = firstRate ? rateValue(firstRate) : null
  const defaultValue = props.defaultValue === undefined ? firstValue : props.defaultValue
  const amount = (money: Money) => (Number(money.amount) === 0 ? <span className={cx.free} data-sf-delivery-free>{m.free}</span> : renderAmount ? renderAmount(money) : formatMoney(money, locale))
  const mode = props.quoteNote ?? 'always'
  const deadline = mode === 'never' ? null : quoteDeadline(rates)
  const note = hydrated && deadline ? quoteNote(deadline, { locale, messages: m, ...(timeZone ? { timeZone } : {}) }) : null
  const shownNote = note && (mode === 'always' || note.soon) ? note : null

  const current = value ?? defaultValue ?? null
  const plan = useMemo(
    () => (layout === 'recommended' ? recommendRates(rates, { count: props.recommendedCount ?? 3, ...(props.groupBy ? { groupBy: props.groupBy } : {}) }) : null),
    [layout, rates, props.recommendedCount, props.groupBy],
  )
  const inMore = plan ? plan.more.some((g) => g.rates.some((r) => rateValue(r) === current)) : false

  const radio = (v: string, describedBy?: string) => (
    <input
      type="radio"
      name={name}
      value={v}
      required={required}
      className={cx.radio}
      {...(describedBy ? { 'aria-describedby': describedBy } : {})}
      {...(value !== undefined ? { checked: value === v, onChange: () => onValueChange?.(v) } : { defaultChecked: v === defaultValue, ...(onValueChange ? { onChange: () => onValueChange(v) } : {}) })}
      {...(testId ? { 'data-testid': testId } : {})}
    />
  )

  const tagText = (t: RateTag | RateBadge) => (t === 'cheapest' ? m.cheapest : t === 'fastest' ? m.fastest : m.bestValue)

  /** One row: [radio] [mark] carrier + service / arrival / tags ........ price. In a carrier group the mark and the carrier name live in the group title. */
  const rateRow = (rate: ShippingRate, opts: { tags: readonly (RateTag | RateBadge)[]; grouped?: boolean }) => {
    const carrier = rateCarrier(rate)
    const service = rateService(rate)
    const eta = rateEta(rate, m, effectiveShipsOn ? { shipsOn: effectiveShipsOn, locale } : { locale })
    const speed = showBadges ? rateSpeed(rate) : null
    return (
      <label key={rate.id} className={cx.option} data-sf-delivery-option data-loading={loading || undefined} data-grouped={opts.grouped || undefined}>
        {radio(rateValue(rate))}
        {marks && !opts.grouped ? (
          // Fixed slot: logos of different widths do not push the text column out of line.
          <span data-sf-delivery-mark aria-hidden="true">
            <BrandMark brand={rate.carrier ?? rate.provider ?? rate.title} size={28} {...(cx.mark ? { className: cx.mark } : {})} />
          </span>
        ) : null}
        <span className={cx.body} data-sf-delivery-body>
          <span className={cx.title} data-sf-delivery-title>
            {carrier ? (
              opts.grouped ? (
                <>
                  {/* The group title already shows the carrier: only screen readers hear it again (each radio keeps a full name). */}
                  <span style={SR_ONLY}>{carrier} </span>
                  <span className={cx.carrier} data-sf-delivery-carrier data-sf-delivery-service-only>
                    {service}
                  </span>
                </>
              ) : (
                <>
                  <span className={cx.carrier} data-sf-delivery-carrier>
                    {carrier}
                  </span>{' '}
                  <span className={cx.service} data-sf-delivery-service>
                    {service}
                  </span>
                </>
              )
            ) : (
              <span className={cx.carrier} data-sf-delivery-carrier>
                {service}
              </span>
            )}
          </span>
          {eta ? (
            <span className={cx.eta} data-sf-delivery-eta>
              {eta}
            </span>
          ) : null}
          {opts.tags.length || speed ? (
            <span className={cx.badges} data-sf-delivery-badges>
              {speed ? (
                <span className={cx.badge} data-sf-delivery-badge={speed}>
                  {speed === 'express' ? m.express : m.sameDay}
                </span>
              ) : null}
              {opts.tags.map((b) => (
                <span key={b} className={cx.badge} data-sf-delivery-badge={b}>
                  {tagText(b)}
                </span>
              ))}
            </span>
          ) : null}
        </span>
        <span className={cx.price} data-sf-delivery-price>
          {amount(rate.cost)}
        </span>
      </label>
    )
  }

  const errorText = error ? (typeof error === 'string' ? error : m.error) : null
  // Free shipping: the only thing left to say. The cheapest non-pickup rate travels as a hidden value.
  const freeRate = free && !loading && pickup.length === 0 ? (rates.find((r) => !r.pickup) ?? null) : null

  return (
    <div className={cx.root} data-sf-delivery data-layout={layout} aria-busy={loading || undefined}>
      {partial && !errorText ? (
        <p role="status" className={cx.partial} data-sf-delivery-partial>
          {m.partial}
        </p>
      ) : null}
      {requoted ? (
        <p role="status" className={cx.partial} data-sf-delivery-requoted>
          {m.requoted}
        </p>
      ) : null}
      {loading ? (
        <span style={SR_ONLY} role="status" data-sf-delivery-loading>
          {m.loading}
        </span>
      ) : null}
      {props.announceReady && !loading && rates.length > 0 ? (
        <span style={SR_ONLY} role="status" data-sf-delivery-ready>
          {freeRate ? m.freeShipping : m.ratesReady.replace('{n}', String(rates.length))}
        </span>
      ) : null}
      {errorText && rates.length === 0 && !loading ? (
        <div role="alert" className={cx.error} data-sf-delivery-error>
          <p>{errorText}</p>
          {onRetry ? (
            <button type="button" className={cx.retry} onClick={onRetry} data-sf-delivery-retry>
              {m.retry}
            </button>
          ) : null}
        </div>
      ) : null}
      {freeRate ? (
        <div className={cx.freeBanner} role={props.announceReady ? undefined : 'status'} data-sf-delivery-free-banner>
          <input type="hidden" name={name} value={rateValue(freeRate)} {...(testId ? { 'data-testid': testId } : {})} />
          <p className={cx.free} data-sf-delivery-free-title>
            <strong>{m.freeShipping}</strong>
          </p>
          <p className={cx.note}>{m.freeShippingNote}</p>
          {effectiveShipsOn ? (
            <p className={cx.eta} data-sf-delivery-ships-on={effectiveShipsOn}>
              {rateEta(freeRate, m, { shipsOn: effectiveShipsOn, locale })}
            </p>
          ) : null}
        </div>
      ) : null}
      {children}
      {loading && rates.length === 0
        ? [0, 1, 2].map((i) => <div key={i} className={cx.skeleton} data-sf-delivery-skeleton aria-hidden="true" />)
        : null}
      {freeRate ? null : flat
        ? flat.map(({ rate, tags }) => rateRow(rate, { tags: showBadges ? tags : [] }))
        : plan
        ? plan.recommended.map(({ rate, tags }) => rateRow(rate, { tags: showBadges ? tags : [] }))
        : rates.map((rate) => rateRow(rate, { tags: badges.get(rate.id) ?? [] }))}
      {plan && plan.moreCount > 0 ? (
        <details className={cx.more} data-sf-delivery-more {...(inMore ? { open: true } : {})}>
          <summary className={cx.moreSummary} data-sf-delivery-more-summary>
            {m.moreOptions.replace('{n}', String(plan.moreCount))}
          </summary>
          <div data-sf-delivery-groups>
            {plan.more.map((g) => {
              const carrierName = g.carrier ? rateCarrier({ carrier: g.carrier }) : null
              const id = `${name}-group-${g.key || 'other'}`
              return (
                <div key={g.key || 'other'} role="group" aria-labelledby={id} className={cx.group} data-sf-delivery-group={g.key || 'other'}>
                  <p id={id} className={cx.groupTitle} data-sf-delivery-group-title>
                    {marks && g.carrier ? <BrandMark brand={g.carrier} size={22} /> : null}
                    <span>{carrierName ?? m.otherCarriers}</span>
                  </p>
                  {g.rates.map((rate) => rateRow(rate, { tags: [], grouped: Boolean(carrierName) }))}
                </div>
              )
            })}
          </div>
        </details>
      ) : null}
      {pickup.map((b) => (
        <label key={b.branch_id} className={cx.option} data-sf-delivery-option data-sf-delivery-pickup>
          {radio(pickupValue(b))}
          {marks ? <PickupGlyph size={28} /> : null}
          <span className={cx.body} data-sf-delivery-body>
            <span className={cx.title} data-sf-delivery-title>
              <span className={cx.carrier} data-sf-delivery-carrier>
                {m.pickupTitle.replace('{name}', b.name)}
              </span>
            </span>
            {b.address || b.city ? (
              <span className={cx.eta} data-sf-delivery-eta>
                {[b.address, b.city].filter(Boolean).join(', ')}
              </span>
            ) : null}
          </span>
          <span className={cx.price} data-sf-delivery-price>
            <span className={cx.free} data-sf-delivery-free>
              {m.free}
            </span>
          </span>
        </label>
      ))}
      {deadline ? (
        <p className={cx.note} data-sf-delivery-note data-soon={shownNote?.soon || undefined} aria-live="polite">
          {shownNote?.text ?? ''}
        </p>
      ) : null}
    </div>
  )
}
