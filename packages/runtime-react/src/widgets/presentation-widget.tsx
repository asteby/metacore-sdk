import * as React from 'react'
import { ArrowDown } from 'lucide-react'
import { FixedBadge } from './delta'
import { fmtCtx, type WidgetRenderProps } from './renderers'
import { WidgetCard, WidgetEmpty } from './widget-card'
import { formatWidgetValue } from './widget-format'
import { worldCountryPaths } from './world-country-paths'

type Series = NonNullable<NonNullable<WidgetRenderProps['data']>['series']>

function Funnel({ series, props }: { series: Series; props: WidgetRenderProps }) {
    const ranks = new Map(props.spec.presentation?.stage_order?.map((key, index) => [key, index]))
    const ordered = [...series].sort((a, b) => (ranks.get(a.key) ?? ranks.size) - (ranks.get(b.key) ?? ranks.size))
    const max = Math.max(1, ...ordered.map((point) => point.value))
    const context = fmtCtx(props.spec, props.locale, props.currency)
    return (
        <ol className="space-y-2">
            {ordered.map((point, index) => (
                <li key={point.key}>
                    {index > 0 && <ArrowDown className="my-1 ml-3 size-3.5 text-muted-foreground" aria-hidden="true" />}
                    <div className="relative isolate flex min-h-12 items-center justify-between gap-3 overflow-hidden rounded-lg bg-muted/55 px-3 py-2">
                        <div className="absolute inset-y-0 left-0 -z-10 rounded-lg bg-linear-to-r from-primary/30 to-primary/10 motion-safe:transition-[width]" style={{ width: `${point.value / max * 100}%` }} aria-hidden="true" />
                        <span className="min-w-0 wrap-break-word text-sm font-medium">{point.label}</span>
                        <span className="shrink-0 text-lg font-semibold tabular-nums">{formatWidgetValue(point.value, context)}</span>
                    </div>
                </li>
            ))}
        </ol>
    )
}

function WorldMap({ series, props }: { series: Series; props: WidgetRenderProps }) {
    const [active, setActive] = React.useState<string>()
    const names = new Intl.DisplayNames(props.locale, { type: 'region', fallback: 'none' })
    const items = series.map((point) => {
        const code = point.country_code ?? point.key
        return { ...point, code, label: /^[A-Z]{2}$/.test(code) && point.label === code ? (names.of(code) ?? code) : point.label }
    })
    const values = new Map(items.filter((point) => /^[A-Z]{2}$/.test(point.code)).map((point) => [point.code, point]))
    const top = Math.max(1, ...items.map((point) => point.value))
    const context = fmtCtx(props.spec, props.locale, props.currency)
    return (
        <div className="grid gap-4 @lg:grid-cols-[minmax(0,2fr)_minmax(8rem,1fr)]">
            <svg viewBox="0 0 720 295" role="img" aria-label={props.spec.title} className="w-full rounded-xl border bg-muted/30 p-2">
                {Object.entries(worldCountryPaths).map(([code, path]) => {
                    const point = values.get(code)
                    const intensity = point ? Math.round(20 + 80 * Math.sqrt(point.value / top)) : 0
                    return <path key={code} d={path} fillRule="evenodd" stroke="var(--background)" strokeWidth={active === code ? 1.4 : 0.45}
                        fill={point ? `color-mix(in srgb, var(--primary) ${intensity}%, var(--muted))` : 'var(--muted-foreground)'}
                        opacity={point ? 1 : 0.2} onMouseEnter={() => setActive(code)} onMouseLeave={() => setActive(undefined)}>
                        {point && <title>{`${point.label}: ${formatWidgetValue(point.value, context)}`}</title>}
                    </path>
                })}
            </svg>
            <ul className="max-h-72 space-y-1 overflow-y-auto" aria-label={props.spec.title}>
                {items.map((point) => (
                    <li key={point.key}>
                        <button type="button" aria-pressed={active === point.code} onClick={() => setActive(active === point.code ? undefined : point.code)}
                            className="flex w-full justify-between gap-3 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:outline focus-visible:outline-ring aria-pressed:bg-primary/10">
                            <span>{point.label}</span><span className="shrink-0 font-semibold tabular-nums">{formatWidgetValue(point.value, context)}</span>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    )
}

export default function PresentationWidget(props: WidgetRenderProps) {
    const series = (props.data?.series ?? []).filter((point) => Number.isFinite(point.value) && point.value >= 0)
    return (
        <WidgetCard data-testid={`widget-${props.spec.key}`} title={props.spec.title} subtitle={props.spec.subtitle} icon={props.spec.icon}
            accent={props.spec.accent} headerExtra={props.fixed ? <FixedBadge /> : undefined}>
            {!series.length ? <WidgetEmpty message={props.emptyText} /> : props.spec.presentation?.variant === 'world-map'
                ? <WorldMap series={series} props={props} /> : <Funnel series={series} props={props} />}
        </WidgetCard>
    )
}
