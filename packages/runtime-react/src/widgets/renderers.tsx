// Built-in dashboard widget renderers, one per declarative `kind`. Each takes
// the resolved spec + computed WidgetData + the format context (locale/currency)
// and renders the body INSIDE a <WidgetCard>. The recharts-backed kinds
// (bar/line/area/pie/donut) live in ./charts so this module — and the package
// index that re-exports it — never pulls recharts into the first paint.

import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { useRouter } from '@tanstack/react-router'
import { cn } from '@asteby/metacore-ui/lib'
import type { DashboardFilter, DashboardWidgetSpec, WidgetData } from '../dashboard-types'
import { currencyLines, currencySeriesList, unknownCurrencyScope } from '../currency-breakdown'
import { useIsPhone } from '../business/use-media-query'
import { WidgetCard, WidgetEmpty } from './widget-card'
import { FixedBadge, WidgetDelta } from './delta'
import { MultiCurrencyStat } from './multi-currency-stat'
import { accentClasses, formatWidgetValue, type WidgetFormatCtx } from './widget-format'

export interface WidgetRenderProps {
    spec: DashboardWidgetSpec
    data?: WidgetData
    locale?: string
    currency?: string
    /** i18n: per-widget empty fallback (already translated). */
    emptyText: string
    /** The dashboard filter in force (absent = no filtering). */
    filter?: DashboardFilter
    /** Compared period already formatted (`01/10–31/10`) for the delta caption. */
    compareLabel?: string
    /** True when the widget ignores the dashboard period (`params.period_override === false`). */
    fixed?: boolean
}

export const fmtCtx = (
    spec: DashboardWidgetSpec,
    locale?: string,
    currency?: string,
): WidgetFormatCtx => ({ format: spec.format, locale, currency })

export const hasSeries = (d?: WidgetData): d is WidgetData & { series: NonNullable<WidgetData['series']> } =>
    Array.isArray(d?.series) && d!.series!.length > 0

// --- stat -----------------------------------------------------------------
export function StatWidget(p: WidgetRenderProps) {
    let value = p.data?.value
    let delta = p.fixed ? undefined : p.data?.delta
    let currency = p.currency
    const byCurrency = p.data?.by_currency
    if (byCurrency?.length) {
        // Several currencies: one line each, never mixed. A single one (after
        // merging the currency-less group into the scope): the regular card.
        const lines = currencyLines(byCurrency, p.currency, unknownCurrencyScope(p.data?.by_branch, p.currency))
        if (lines.length > 1) {
            return (
                <MultiCurrencyStat
                    spec={p.spec}
                    byCurrency={p.fixed ? byCurrency.map(({ currency: c, value: v }) => ({ currency: c, value: v })) : byCurrency}
                    byBranch={p.data?.by_branch}
                    scopeCurrency={p.currency}
                    locale={p.locale}
                    compareLabel={p.compareLabel}
                    headerExtra={p.fixed ? <FixedBadge /> : undefined}
                />
            )
        }
        if (lines.length === 1) {
            value = lines[0].value
            delta = p.fixed ? undefined : lines[0].delta
            currency = lines[0].currency || p.currency
        }
    }
    const ctx = fmtCtx(p.spec, p.locale, currency)
    const hasValue = typeof value === 'number' && !Number.isNaN(value)
    return (
        <WidgetCard
            data-testid={`widget-${p.spec.key}`}
            title={p.spec.title}
            subtitle={p.spec.subtitle}
            icon={p.spec.icon}
            accent={p.spec.accent}
            headerExtra={
                p.fixed ? (
                    <FixedBadge />
                ) : typeof delta === 'number' ? (
                    <WidgetDelta delta={delta} locale={p.locale} compareLabel={p.compareLabel} />
                ) : undefined
            }
        >
            {hasValue ? (
                <div className="flex min-h-[2.5rem] min-w-0 items-end max-md:min-h-0">
                    {/* Fluid size from the card width (cqi) so long amounts like
                        "16.497,82" never get clipped on 2-column phone grids;
                        wraps as a last resort instead of overflowing. */}
                    <div
                        title={formatWidgetValue(value!, ctx)}
                        className="min-w-0 max-w-full break-words text-[length:clamp(1.25rem,13cqi,2rem)] font-semibold leading-none tabular-nums tracking-tight text-foreground [overflow-wrap:anywhere]"
                    >
                        {formatWidgetValue(value!, ctx)}
                    </div>
                </div>
            ) : (
                <div className="flex min-h-[2.5rem] items-center text-sm text-muted-foreground">
                    {p.emptyText}
                </div>
            )}
        </WidgetCard>
    )
}
// --- list (top-N with proportion bars) ------------------------------------
function countryFlag(code?: string) {
    const normalized = code?.toUpperCase()
    if (!normalized || !/^[A-Z]{2}$/.test(normalized)) return undefined
    const regionalIndicator = 0x1f1e6 - 'A'.charCodeAt(0)
    return String.fromCodePoint(regionalIndicator + normalized.charCodeAt(0), regionalIndicator + normalized.charCodeAt(1))
}

/** Rows a list widget shows on a phone before «Ver todo» (per currency section). */
const PHONE_LIST_ROWS = 5

/** Internal path of the widget's link (hosts add `link.href` to the spec), if any. */
function widgetHref(spec: DashboardWidgetSpec): string | undefined {
    const href = (spec as { link?: { href?: unknown } }).link?.href
    return typeof href === 'string' && href.startsWith('/') && !href.startsWith('//') ? href : undefined
}

/** Real anchor (new tab works); a plain click stays inside the app when there is a router. */
function SeeAllLink({ href, className, children }: { href: string; className: string; children: React.ReactNode }) {
    const router = useRouter({ warn: false }) as ReturnType<typeof useRouter> | null | undefined
    // The link is app-relative; the host may be mounted under a basepath (`/app`).
    const base = router?.basepath?.replace(/\/$/, '') ?? ''
    const target = `${base}${href}`
    return (
        <a
            href={target}
            className={className}
            onClick={(e) => {
                if (!router || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
                e.preventDefault()
                router.history.push(target)
            }}
        >
            {children}
        </a>
    )
}

export function ListWidget(p: WidgetRenderProps) {
    const { t } = useTranslation()
    const phone = useIsPhone()
    const [expanded, setExpanded] = React.useState(false)
    const a = accentClasses(p.spec.accent)
    // One section per currency when the rows span several (never mixed).
    const perCurrency = currencySeriesList(p.data, p.currency)
    const sections =
        perCurrency.length > 1
            ? perCurrency
            : [
                  {
                      currency: perCurrency[0]?.currency ?? p.currency ?? '',
                      series: perCurrency[0]?.series ?? p.data?.series ?? [],
                  },
              ]
    const hasAny = sections.some((s) => s.series.length > 0)
    const overflows = phone && sections.some((s) => s.series.length > PHONE_LIST_ROWS)
    const capped = overflows && !expanded
    const href = widgetHref(p.spec)
    const moreClass =
        'inline-flex min-h-11 items-center justify-center self-stretch rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'
    const seeAll = t('dashboardWidget.seeAll', { defaultValue: 'Ver todo' })
    return (
        <WidgetCard
            data-testid={`widget-${p.spec.key}`}
            title={p.spec.title}
            subtitle={p.spec.subtitle}
            icon={p.spec.icon}
            accent={p.spec.accent}
            headerExtra={p.fixed ? <FixedBadge /> : undefined}
        >
            {hasAny ? (
                <div className="flex flex-col gap-4">
                    {sections.map((sec) => {
                        const ctx = fmtCtx(p.spec, p.locale, sec.currency || p.currency)
                        const max = sec.series.reduce((m, s) => Math.max(m, s.value), 0) || 1
                        return (
                            <section
                                key={sec.currency}
                                aria-label={sections.length > 1 ? sec.currency : undefined}
                                className="flex flex-col gap-2"
                            >
                                {sections.length > 1 ? (
                                    <h4 className="text-xs font-semibold tracking-wide text-muted-foreground">
                                        {sec.currency}
                                    </h4>
                                ) : null}
                                <ul className="flex flex-col gap-2.5">
                                    {(capped ? sec.series.slice(0, PHONE_LIST_ROWS) : sec.series).map((pt) => (
                                        <li key={pt.key} className="flex flex-col gap-1">
                                            <div className="flex items-baseline justify-between gap-2 text-xs">
                                                <span className="flex min-w-0 items-baseline gap-2" title={pt.label}>
                                                    {pt.country_code ? <span aria-hidden="true" className="shrink-0">{countryFlag(pt.country_code)}</span> : null}
                                                    <span className="min-w-0 break-words text-foreground [overflow-wrap:anywhere]">{pt.label}</span>
                                                </span>
                                                <span className="shrink-0 font-medium tabular-nums text-muted-foreground">
                                                    {formatWidgetValue(pt.value, ctx)}
                                                </span>
                                            </div>
                                            <div className={cn('h-1.5 w-full overflow-hidden rounded-full', a.track)}>
                                                <div
                                                    className={cn('h-full rounded-full transition-all', a.bar)}
                                                    style={{ width: `${Math.max(0, (pt.value / max) * 100)}%` }}
                                                />
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )
                    })}
                    {!overflows ? null : href ? (
                        <SeeAllLink href={href} className={moreClass}>
                            {seeAll}
                        </SeeAllLink>
                    ) : (
                        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className={moreClass}>
                            {expanded ? t('dashboardWidget.seeLess', { defaultValue: 'Ver menos' }) : seeAll}
                        </button>
                    )}
                </div>
            ) : (
                <WidgetEmpty message={p.emptyText} />
            )}
        </WidgetCard>
    )
}

// --- progress -------------------------------------------------------------
// A scalar rendered as a proportion bar. When `format:'percent'` the value is
// a fraction in [0,1]; otherwise it's shown as the big number with a full bar.
export function ProgressWidget(p: WidgetRenderProps) {
    const ctx = fmtCtx(p.spec, p.locale, p.currency)
    const a = accentClasses(p.spec.accent)
    const value = p.data?.value
    const hasValue = typeof value === 'number' && !Number.isNaN(value)
    const pct =
        p.spec.format === 'percent'
            ? Math.min(100, Math.max(0, (value ?? 0) * 100))
            : 100
    return (
        <WidgetCard
            data-testid={`widget-${p.spec.key}`}
            title={p.spec.title}
            subtitle={p.spec.subtitle}
            icon={p.spec.icon}
            accent={p.spec.accent}
            headerExtra={p.fixed ? <FixedBadge /> : undefined}
        >
            {hasValue ? (
                <div className="flex flex-col gap-2">
                    <div className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
                        {formatWidgetValue(value!, ctx)}
                    </div>
                    <div className={cn('h-2 w-full overflow-hidden rounded-full', a.track)}>
                        <div
                            className={cn('h-full rounded-full transition-all duration-500', a.bar)}
                            style={{ width: `${pct}%` }}
                        />
                    </div>
                </div>
            ) : (
                <WidgetEmpty message={p.emptyText} />
            )}
        </WidgetCard>
    )
}
