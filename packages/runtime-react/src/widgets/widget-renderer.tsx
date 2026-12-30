// Per-widget dispatcher: maps a spec.kind to its built-in renderer (or a
// federated <Slot> for kind:"custom"), wrapped in an error boundary so a single
// broken widget renders its own error card instead of tumbling the grid.

import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { formatDashboardRange, resolveDashboardPeriod } from '../dashboard-filter'
import { Slot } from '../slot'
import type { DashboardFilter, DashboardWidgetSpec, WidgetData, WidgetSize } from '../dashboard-types'
import {
    MIXED_CURRENCIES_REASON,
    TOO_MANY_BRANCHES_REASON,
    TOO_MANY_CURRENCIES_REASON,
    isCurrencyGuardReason,
} from '../currency-breakdown'
import { WidgetCard, WidgetEmpty, WidgetError } from './widget-card'
import {
    StatWidget,
    ListWidget,
    ProgressWidget,
    type WidgetRenderProps,
} from './renderers'
import {
    BarWidget,
    LineWidget,
    AreaWidget,
    PieWidget,
    DonutWidget,
} from './lazy-charts'

/** Maps a widget size to its column span in the 4-col grid. */
export const SIZE_SPAN: Record<WidgetSize, number> = {
    sm: 1,
    md: 2,
    lg: 3,
    full: 4,
}

/** Tailwind col-span class per size (static → scanned in this package build).
 * Grid is 2 cols on mobile, 4 on lg: sm=quarter, md=half, lg=¾, full=row. */
export const SIZE_CLASS: Record<WidgetSize, string> = {
    sm: 'col-span-1 lg:col-span-1',
    md: 'col-span-2 lg:col-span-2',
    lg: 'col-span-2 lg:col-span-3',
    full: 'col-span-2 lg:col-span-4',
}

/** Kinds that render a chart/list and want extra vertical room (2 grid rows).
 * Stat/progress stay a single compact row so KPIs read like KPIs, not slabs. */
const TALL_KINDS = new Set(['bar', 'line', 'area', 'pie', 'donut', 'list', 'custom'])

/** Default footprint when a spec omits `size`: charts go half-width, stats a
 * quarter — so a tablero of mixed widgets packs densely without manual sizing. */
export function defaultSize(spec: DashboardWidgetSpec): WidgetSize {
    if (spec.size) return spec.size
    return TALL_KINDS.has(spec.kind) ? 'md' : 'sm'
}

/** Kinds backed by a chart: unreadable in half a phone row. */
const CHART_KINDS = new Set(['bar', 'line', 'area', 'pie', 'donut'])

/** Combined col + row span for a widget's grid cell. Row-span drives the
 * height contrast (chart=2, stat=1) that makes the layout feel designed. */
export function spanClass(spec: DashboardWidgetSpec): string {
    const size = defaultSize(spec)
    // `sm` charts keep their desktop quarter but take the full row on phones.
    const col = size === 'sm' && CHART_KINDS.has(spec.kind) ? 'col-span-2 lg:col-span-1' : SIZE_CLASS[size]
    return `${col} ${TALL_KINDS.has(spec.kind) ? 'row-span-2' : 'row-span-1'}`
}

/** True for chart/list widgets that occupy 2 rows. Used to order compact KPIs
 * before charts in the unified grid so the top reads as a metric band. */
export function isTallWidget(spec: DashboardWidgetSpec): boolean {
    return TALL_KINDS.has(spec.kind)
}

const RENDERERS: Record<
    string,
    (p: WidgetRenderProps) => React.ReactElement
> = {
    stat: StatWidget,
    bar: BarWidget,
    line: LineWidget,
    area: AreaWidget,
    pie: PieWidget,
    donut: DonutWidget,
    list: ListWidget,
    progress: ProgressWidget,
}

const PresentationWidget = React.lazy(() => import('./presentation-widget'))

interface BoundaryProps {
    spec: DashboardWidgetSpec
    message: string
    children: React.ReactNode
}
interface BoundaryState {
    error: boolean
}

/** Isolated boundary: a throwing widget renders its own error card. */
class WidgetErrorBoundary extends React.Component<BoundaryProps, BoundaryState> {
    state: BoundaryState = { error: false }
    static getDerivedStateFromError(): BoundaryState {
        return { error: true }
    }
    render() {
        if (this.state.error) {
            return (
                <WidgetCard
                    data-testid={`widget-${this.props.spec.key}`}
                    title={this.props.spec.title}
                    subtitle={this.props.spec.subtitle}
                    icon={this.props.spec.icon}
                    accent={this.props.spec.accent}
                >
                    <WidgetError message={this.props.message} />
                </WidgetCard>
            )
        }
        return this.props.children
    }
}

export interface WidgetRendererProps {
    spec: DashboardWidgetSpec
    data?: WidgetData
    locale?: string
    currency?: string
    /** Translated empty fallback for this widget. */
    emptyText: string
    /** Translated error message for this widget. */
    errorText: string
    /**
     * The dashboard filter in force. Absent = no filtering: nothing below
     * changes (no "fixed" badge, no comparison caption).
     */
    filter?: DashboardFilter
    /** Compared period already formatted (`01/10–31/10`), shown under the delta. */
    compareLabel?: string
}

/** Strips every delta from a widget's data (a fixed widget has no comparison). */
function withoutDelta(d?: WidgetData): WidgetData | undefined {
    if (!d) return d
    const { delta: _delta, ...rest } = d
    return rest.by_currency
        ? { ...rest, by_currency: rest.by_currency.map(({ currency, value }) => ({ currency, value })) }
        : rest
}

/** Why a widget has no total, as an informational card (not an error). */
function UnavailableCard({
    spec,
    reason,
    singleBranch,
}: {
    spec: DashboardWidgetSpec
    reason?: string
    singleBranch: boolean
}) {
    const { t } = useTranslation()
    let message: string
    switch (reason) {
        case TOO_MANY_CURRENCIES_REASON:
            message = t('dashboardWidget.tooManyCurrencies', {
                defaultValue: 'There are too many currencies to show this widget in full. Filter by branch.',
            })
            break
        case TOO_MANY_BRANCHES_REASON:
            message = t('dashboardWidget.tooManyBranches', {
                defaultValue: 'There are too many branches to show this widget in full. Filter by branch.',
            })
            break
        case MIXED_CURRENCIES_REASON:
            message = singleBranch
                ? t('dashboardWidget.mixedCurrenciesBranch', {
                      defaultValue: 'This widget spans several currencies, which are not converted, so it shows no total.',
                  })
                : t('dashboardWidget.mixedCurrenciesAll', {
                      defaultValue: 'Pick a branch to see this widget: there are several currencies and they are not converted.',
                  })
            break
        default:
            message = t('dashboardWidget.unavailable', { defaultValue: 'No total is available for this widget.' })
    }
    return (
        <WidgetCard
            data-testid={`widget-${spec.key}`}
            title={spec.title}
            subtitle={spec.subtitle}
            icon={spec.icon}
            accent={spec.accent}
        >
            <div role="status">
                <WidgetEmpty message={message} />
            </div>
        </WidgetCard>
    )
}

/**
 * Renders one widget. `kind:"custom"` defers to the federated slot
 * (`spec.slot ?? 'dashboard.widgets'`) inside the same card chrome so it
 * combines with the declarative widgets.
 */
export function WidgetRenderer({
    spec,
    data,
    locale,
    currency,
    emptyText,
    errorText,
    filter,
    compareLabel,
}: WidgetRendererProps) {
    const { t } = useTranslation()
    // `params.period_override === false` only means something under a filter.
    const fixed = !!filter && spec.params?.period_override === false
    const rawData = data
    data = fixed ? withoutDelta(rawData) : rawData
    const labels = spec.presentation?.series_labels
    if (labels && data?.series) {
        data = { ...data, series: data.series.map((point) => Object.prototype.hasOwnProperty.call(labels, point.key)
            ? { ...point, label: t(labels[point.key], { defaultValue: point.label }) } : point) }
    }
    // Rows' own currency wins; then the widget's fixed one; then the board's.
    currency = data?.currency || spec.params?.currency || currency
    let body: React.ReactNode
    if (data && (data.unavailable || isCurrencyGuardReason(data.reason))) {
        body = <UnavailableCard spec={spec} reason={data.reason} singleBranch={filter?.branches?.length === 1} />
    } else if (spec.kind === 'custom') {
        body = (
            <WidgetCard
                data-testid={`widget-${spec.key}`}
                title={spec.title}
                subtitle={spec.subtitle}
                icon={spec.icon}
                accent={spec.accent}
            >
                <Slot
                    name={spec.slot ?? 'dashboard.widgets'}
                    props={{ spec, data, locale, currency }}
                    fallback={
                        <div className="flex flex-1 items-center justify-center py-6 text-xs text-muted-foreground">
                            {emptyText}
                        </div>
                    }
                />
            </WidgetCard>
        )
    } else {
        const variant = spec.presentation?.variant
        const Renderer = (variant === 'funnel' || variant === 'world-map') && spec.kind !== 'stat' && !data?.by_currency?.length
            ? PresentationWidget : RENDERERS[spec.kind]
        body = Renderer ? (
            <React.Suspense fallback={<WidgetSkeleton spec={spec} />}><Renderer
                spec={spec}
                data={data}
                locale={locale}
                currency={currency}
                emptyText={emptyText}
                filter={filter}
                compareLabel={
                    fixed
                        ? undefined
                        : data?.compare_period
                          ? formatDashboardRange(data.compare_period, locale, true, filter ? Number(resolveDashboardPeriod(filter).to.slice(0, 4)) : undefined)
                          : compareLabel
                }
                fixed={fixed}
            /></React.Suspense>
        ) : (
            <WidgetCard
                data-testid={`widget-${spec.key}`}
                title={spec.title}
                subtitle={spec.subtitle}
                icon={spec.icon}
                accent={spec.accent}
            >
                <WidgetError message={errorText} />
            </WidgetCard>
        )
    }

    return (
        <WidgetErrorBoundary spec={spec} message={errorText}>
            {body}
        </WidgetErrorBoundary>
    )
}

/** Skeleton placeholder shown per widget while data loads. */
export function WidgetSkeleton({ spec }: { spec: DashboardWidgetSpec }) {
    const isChart =
        spec.kind !== 'stat' && spec.kind !== 'progress' && spec.kind !== 'custom'
    return (
        <WidgetCard
            data-testid={`widget-skeleton-${spec.key}`}
            title={spec.title}
            subtitle={spec.subtitle}
            icon={spec.icon}
            accent={spec.accent}
        >
            {isChart ? (
                <div className="h-[132px] w-full animate-pulse rounded-md bg-muted" />
            ) : (
                <div className="flex flex-col gap-2">
                    <div className="h-8 w-2/3 animate-pulse rounded bg-muted" />
                    <div className="h-2 w-full animate-pulse rounded bg-muted/60" />
                </div>
            )}
        </WidgetCard>
    )
}
