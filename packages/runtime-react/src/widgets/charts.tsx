// recharts-backed dashboard widgets (bar, line, area, pie, donut). Kept out of
// the package index on purpose: recharts is ~100 KB gzip and must not ride in
// the host's first paint. `WidgetRenderer` loads this module with React.lazy;
// hosts that want the components directly import
// `@asteby/metacore-runtime-react/charts`. The chart bodies live in
// `@asteby/metacore-charts/recharts`; this file only adds the WidgetCard chrome.

import * as React from 'react'
import { useTranslation } from 'react-i18next'
import {
    AreaChartBody,
    BarChartBody,
    DonutChartBody,
    LineChartBody,
    PieChartBody,
    type ChartBodyProps,
} from '@asteby/metacore-charts/recharts'
import { currencySeriesList } from '../currency-breakdown'
import { WidgetCard, WidgetEmpty } from './widget-card'
import { FixedBadge } from './delta'
import { hasSeries, type WidgetRenderProps } from './renderers'

export type { WidgetRenderProps }

/** Kinds where one chart can carry several series (shared X axis). */
const MULTI_SERIES = new Set<React.ComponentType<ChartBodyProps>>([BarChartBody, LineChartBody, AreaChartBody])

function ChartWidget(p: WidgetRenderProps & { Body: React.ComponentType<ChartBodyProps> }) {
    const { Body } = p
    const { t } = useTranslation()
    const perCurrency = currencySeriesList(p.data, p.currency)
    const several = perCurrency.length > 1
    const legendLabel = t('dashboardWidget.seriesByCurrency', { defaultValue: 'Series by currency' })
    const note = t('dashboardWidget.seriesByCurrencyNote', {
        defaultValue: 'Each series is in its own currency and scale; they are not converted.',
    })
    const common = {
        accent: p.spec.accent,
        format: p.spec.format,
        locale: p.locale,
        id: p.spec.key,
        othersLabel: t('dashboardWidget.others', { defaultValue: 'Otros' }),
    }

    let body: React.ReactNode
    if (several && MULTI_SERIES.has(Body)) {
        // One series per currency on the same chart, legend + dash pattern: never
        // summed, never reported as unavailable.
        body = (
            <>
                <Body
                    {...common}
                    series={perCurrency[0].series}
                    currency={perCurrency[0].currency}
                    groups={perCurrency.map((g) => ({
                        id: g.currency || '_',
                        label: g.currency || '—',
                        currency: g.currency || undefined,
                        series: g.series,
                    }))}
                    legendLabel={legendLabel}
                />
                <p className="mt-1 text-[11px] text-muted-foreground">{note}</p>
            </>
        )
    } else if (several) {
        // Pie/donut cannot share an axis: one chart per currency.
        body = (
            <div className="flex flex-col gap-3">
                {perCurrency.map((g) => (
                    <section key={g.currency} aria-label={g.currency} className="flex flex-col gap-1">
                        <h4 className="text-xs font-semibold tracking-wide text-muted-foreground">{g.currency}</h4>
                        <Body {...common} series={g.series} currency={g.currency || p.currency} id={`${p.spec.key}-${g.currency}`} />
                    </section>
                ))}
                <p className="text-[11px] text-muted-foreground">{note}</p>
            </div>
        )
    } else {
        const only = perCurrency[0]
        const series = only?.series ?? (hasSeries(p.data) ? p.data.series : undefined)
        body = series && series.length > 0 ? (
            <Body {...common} series={series} currency={only?.currency || p.currency} />
        ) : (
            <WidgetEmpty message={p.emptyText} />
        )
    }

    return (
        <WidgetCard
            data-testid={`widget-${p.spec.key}`}
            title={p.spec.title}
            subtitle={p.spec.subtitle}
            icon={p.spec.icon}
            accent={p.spec.accent}
            headerExtra={p.fixed ? <FixedBadge /> : undefined}
        >
            {body}
        </WidgetCard>
    )
}

export function BarWidget(p: WidgetRenderProps) {
    return <ChartWidget {...p} Body={BarChartBody} />
}
export function LineWidget(p: WidgetRenderProps) {
    return <ChartWidget {...p} Body={LineChartBody} />
}
export function AreaWidget(p: WidgetRenderProps) {
    return <ChartWidget {...p} Body={AreaChartBody} />
}
export function PieWidget(p: WidgetRenderProps) {
    return <ChartWidget {...p} Body={PieChartBody} />
}
export function DonutWidget(p: WidgetRenderProps) {
    return <ChartWidget {...p} Body={DonutChartBody} />
}
