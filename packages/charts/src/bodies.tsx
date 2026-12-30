// recharts-backed chart bodies (bar, line, area, pie, donut) WITHOUT any card
// chrome: hosts wrap them in their own card (runtime-react wraps them in
// WidgetCard). Colors come from theme CSS vars (dark-mode safe), curves are
// smooth, axes/legends compact, tooltips on. This module statically imports
// recharts (~100 KB gzip) — reach it only through `./recharts` or the lazy
// facades in the package index.

import * as React from 'react'
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    Line,
    LineChart,
    Pie,
    PieChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from 'recharts'
import { CHART_BODY_HEIGHT, CHART_BODY_HEIGHT_NARROW } from './constants'
import {
    accentClasses,
    paletteColor,
    formatWidgetValue,
    formatAxisTick,
    CHART_GRID,
    CHART_MUTED,
    type WidgetAccent,
    type WidgetFormatCtx,
} from './format'

export interface ChartPoint {
    key: string
    label: string
    value: number
}

/**
 * One series per group (e.g. one per currency). With 2+ groups the line/area/bar
 * bodies draw every group on the same chart with a legend; each group's values
 * are formatted with ITS OWN currency and are never summed or converted.
 */
export interface ChartGroup {
    /** Unique id; also the data key. */
    id: string
    /** Legend + tooltip label (e.g. the currency code). */
    label: string
    /** ISO-4217 code used to format this group's values. */
    currency?: string
    series: ReadonlyArray<ChartPoint>
}

export interface ChartBodyProps {
    series: ReadonlyArray<ChartPoint>
    /** 2+ groups switch bar/line/area to a multi-series chart (see ChartGroup). */
    groups?: ReadonlyArray<ChartGroup>
    /** Accessible name of the legend of a multi-series chart. */
    legendLabel?: string
    accent?: WidgetAccent
    format?: WidgetFormatCtx['format']
    locale?: string
    currency?: string
    /**
     * Fixed body height in px (ResponsiveContainer needs a definite one).
     * Default 190; 140 in a narrow container on a phone.
     */
    height?: number
    /** Used to namespace the area gradient id. */
    id?: string
    /** Legend label of the grouped tail of a pie/donut in a narrow container. Default «Otros». */
    othersLabel?: string
}

export { CHART_BODY_HEIGHT }

const fmt = (p: ChartBodyProps): WidgetFormatCtx => ({ format: p.format, locale: p.locale, currency: p.currency })

/** Container width below which a phone gets the compact layout. */
const NARROW_WIDTH = 480

/**
 * True when the chart sits in a narrow container ON A PHONE. The viewport is part
 * of the test on purpose: a quarter-width card on a desktop keeps its layout.
 */
function useNarrow<T extends HTMLElement>(): [React.RefObject<T | null>, boolean] {
    const ref = React.useRef<T>(null)
    const [narrow, setNarrow] = React.useState(false)
    React.useLayoutEffect(() => {
        const el = ref.current
        if (!el || typeof window.matchMedia !== 'function') return
        const phone = window.matchMedia('(max-width: 767px)')
        const measure = () => setNarrow(phone.matches && el.clientWidth < NARROW_WIDTH)
        measure()
        phone.addEventListener?.('change', measure)
        const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined
        observer?.observe(el)
        return () => {
            phone.removeEventListener?.('change', measure)
            observer?.disconnect()
        }
    }, [])
    return [ref, narrow]
}

function ChartArea({ height, children }: { height?: number; children: React.ReactElement }) {
    const [ref, narrow] = useNarrow<HTMLDivElement>()
    return (
        <div ref={ref} style={{ height: height ?? (narrow ? CHART_BODY_HEIGHT_NARROW : CHART_BODY_HEIGHT), width: '100%' }}>
            <ResponsiveContainer width="100%" height="100%">
                {children}
            </ResponsiveContainer>
        </div>
    )
}

function ChartTooltip({ ctx }: { ctx: WidgetFormatCtx }) {
    return (
        <Tooltip
            cursor={{ fill: 'var(--muted, rgba(148,163,184,0.12))', opacity: 0.4 }}
            contentStyle={{
                background: 'var(--popover, #fff)',
                border: '1px solid var(--border, #e2e8f0)',
                borderRadius: 8,
                fontSize: 12,
                color: 'var(--popover-foreground, #0f172a)',
                boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
            }}
            labelStyle={{ color: 'var(--muted-foreground, #64748b)', marginBottom: 2 }}
            formatter={(v) => formatWidgetValue(Number(v), ctx)}
        />
    )
}

const tick = { fontSize: 10, fill: CHART_MUTED }

function dateTick(label: string, locale?: string): string {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(label)) return label
    const date = new Date(`${label}T00:00:00Z`)
    if (!Number.isFinite(date.getTime())) return label
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone: 'UTC' }).format(date)
}

// Dash patterns so groups differ by more than colour (WCAG 1.4.1).
const DASHES = ['0', '6 3', '2 3', '8 3 2 3']
const dashOf = (i: number) => DASHES[i % DASHES.length]

const isMulti = (p: ChartBodyProps): p is ChartBodyProps & { groups: ReadonlyArray<ChartGroup> } =>
    !!p.groups && p.groups.length > 1

/** Rows keyed by bucket, one column per group id (union of buckets, first-seen order). */
function mergeGroups(groups: ReadonlyArray<ChartGroup>): Array<Record<string, string | number>> {
    const rows = new Map<string, Record<string, string | number>>()
    for (const g of groups) {
        for (const pt of g.series) {
            const row = rows.get(pt.key) ?? { key: pt.key, label: pt.label }
            row[g.id] = pt.value
            rows.set(pt.key, row)
        }
    }
    return [...rows.values()]
}

function GroupLegend({ groups, label }: { groups: ReadonlyArray<ChartGroup>; label?: string }) {
    return (
        <ul aria-label={label} data-testid="chart-legend" className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {groups.map((g, i) => (
                <li key={g.id} className="flex items-center gap-1.5">
                    <svg width="18" height="8" aria-hidden="true" focusable="false">
                        <line x1="0" y1="4" x2="18" y2="4" stroke={paletteColor(i)} strokeWidth="2.5" strokeDasharray={dashOf(i)} />
                    </svg>
                    <span>{g.label}</span>
                </li>
            ))}
        </ul>
    )
}

function GroupTooltip({ groups, locale }: { groups: ReadonlyArray<ChartGroup>; locale?: string }) {
    const by = new Map(groups.map((g) => [g.id, g]))
    return (
        <Tooltip
            cursor={{ fill: 'var(--muted, rgba(148,163,184,0.12))', opacity: 0.4 }}
            contentStyle={{
                background: 'var(--popover, #fff)',
                border: '1px solid var(--border, #e2e8f0)',
                borderRadius: 8,
                fontSize: 12,
                color: 'var(--popover-foreground, #0f172a)',
                boxShadow: '0 4px 16px rgba(0,0,0,0.08)',
            }}
            labelStyle={{ color: 'var(--muted-foreground, #64748b)', marginBottom: 2 }}
            formatter={(v, _name, item) => {
                const g = by.get(String((item as { dataKey?: unknown })?.dataKey))
                return formatWidgetValue(Number(v), { format: 'currency', locale, currency: g?.currency })
            }}
            itemSorter={() => 0}
        />
    )
}

/**
 * Multi-series bar/line/area: shared X axis, and ONE Y axis PER GROUP so a small
 * currency is not flattened against a large one (the first group on the left,
 * the second on the right, further groups keep their own hidden scale). Each
 * axis formats its ticks in its group's currency; nothing is converted.
 */
function MultiBody(p: ChartBodyProps & { groups: ReadonlyArray<ChartGroup>; variant: 'bar' | 'line' | 'area' }) {
    const data = mergeGroups(p.groups)
    const common = (
        <>
            <CartesianGrid vertical={false} stroke={CHART_GRID} strokeDasharray="3 3" />
            <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" tickFormatter={(label) => dateTick(label, p.locale)} />
            {p.groups.map((g, i) => (
                <YAxis
                    key={g.id}
                    yAxisId={g.id}
                    orientation={i === 1 ? 'right' : 'left'}
                    hide={i > 1}
                    tick={{ ...tick, fill: i < 2 ? paletteColor(i) : CHART_MUTED }}
                    tickLine={false}
                    axisLine={false}
                    width={i === 0 ? 44 : i === 1 ? 60 : 0}
                    tickFormatter={(v: number) =>
                        formatAxisTick(v, { format: g.currency ? 'currency' : 'compact', locale: p.locale, currency: g.currency })
                    }
                />
            ))}
            <GroupTooltip groups={p.groups} locale={p.locale} />
        </>
    )
    const margin = { top: 4, right: p.groups.length > 1 ? 0 : 6, left: -8, bottom: 0 }
    let chart: React.ReactElement
    if (p.variant === 'bar') {
        chart = (
            <BarChart data={data} margin={margin}>
                {common}
                {p.groups.map((g, i) => (
                    <Bar key={g.id} yAxisId={g.id} dataKey={g.id} name={g.label} fill={paletteColor(i)} radius={[4, 4, 0, 0]} maxBarSize={32} />
                ))}
            </BarChart>
        )
    } else if (p.variant === 'area') {
        chart = (
            <AreaChart data={data} margin={margin}>
                {common}
                {p.groups.map((g, i) => (
                    <Area key={g.id} yAxisId={g.id} type="monotone" dataKey={g.id} name={g.label} stroke={paletteColor(i)} strokeDasharray={dashOf(i)} strokeWidth={2} fill={paletteColor(i)} fillOpacity={0.08} />
                ))}
            </AreaChart>
        )
    } else {
        chart = (
            <LineChart data={data} margin={margin}>
                {common}
                {p.groups.map((g, i) => (
                    <Line key={g.id} yAxisId={g.id} type="monotone" dataKey={g.id} name={g.label} stroke={paletteColor(i)} strokeDasharray={dashOf(i)} strokeWidth={2} dot={false} activeDot={{ r: 4 }} connectNulls />
                ))}
            </LineChart>
        )
    }
    return (
        <div>
            <ChartArea height={p.height}>{chart}</ChartArea>
            <GroupLegend groups={p.groups} label={p.legendLabel} />
        </div>
    )
}

export function BarChartBody(p: ChartBodyProps) {
    if (isMulti(p)) return <MultiBody {...p} variant="bar" />
    const ctx = fmt(p)
    const a = accentClasses(p.accent)
    return (
        <ChartArea height={p.height}>
            <BarChart data={p.series as ChartPoint[]} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={CHART_GRID} strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" tickFormatter={(label) => dateTick(label, p.locale)} />
                <YAxis tick={tick} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => formatAxisTick(v, ctx)} />
                <ChartTooltip ctx={ctx} />
                <Bar dataKey="value" fill={a.chartVar} radius={[4, 4, 0, 0]} maxBarSize={48} />
            </BarChart>
        </ChartArea>
    )
}

export function LineChartBody(p: ChartBodyProps) {
    if (isMulti(p)) return <MultiBody {...p} variant="line" />
    const ctx = fmt(p)
    const a = accentClasses(p.accent)
    return (
        <ChartArea height={p.height}>
            <LineChart data={p.series as ChartPoint[]} margin={{ top: 4, right: 6, left: -16, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={CHART_GRID} strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" tickFormatter={(label) => dateTick(label, p.locale)} />
                <YAxis tick={tick} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => formatAxisTick(v, ctx)} />
                <ChartTooltip ctx={ctx} />
                <Line type="monotone" dataKey="value" stroke={a.chartVar} strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
            </LineChart>
        </ChartArea>
    )
}

export function AreaChartBody(p: ChartBodyProps) {
    if (isMulti(p)) return <MultiBody {...p} variant="area" />
    const ctx = fmt(p)
    const a = accentClasses(p.accent)
    const gradId = `mc-grad-${p.id ?? 'area'}`
    return (
        <ChartArea height={p.height}>
            <AreaChart data={p.series as ChartPoint[]} margin={{ top: 4, right: 6, left: -16, bottom: 0 }}>
                <defs>
                    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={a.chartVar} stopOpacity={0.35} />
                        <stop offset="100%" stopColor={a.chartVar} stopOpacity={0.02} />
                    </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={CHART_GRID} strokeDasharray="3 3" />
                <XAxis dataKey="label" tick={tick} tickLine={false} axisLine={false} interval="preserveStartEnd" tickFormatter={(label) => dateTick(label, p.locale)} />
                <YAxis tick={tick} tickLine={false} axisLine={false} width={44} tickFormatter={(v: number) => formatAxisTick(v, ctx)} />
                <ChartTooltip ctx={ctx} />
                <Area type="monotone" dataKey="value" stroke={a.chartVar} strokeWidth={2} fill={`url(#${gradId})`} />
            </AreaChart>
        </ChartArea>
    )
}

/** Slices named in the compact legend; the rest are added up. */
const NARROW_SLICES = 4

interface Slice extends ChartPoint {
    color: string
}

/** Largest slices first + the rest as one, each keeping the colour it has in the full chart. */
function topSlices(slices: Slice[], othersLabel: string): Slice[] {
    // Grouping a single slice would save no row and only hide its name.
    if (slices.length <= NARROW_SLICES + 1) return slices
    const sorted = [...slices].sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    const rest = sorted.slice(NARROW_SLICES)
    return [
        ...sorted.slice(0, NARROW_SLICES),
        { key: '__others', label: othersLabel, value: rest.reduce((sum, s) => sum + s.value, 0), color: CHART_MUTED },
    ]
}

function CircularBody(p: ChartBodyProps & { variant: 'pie' | 'donut' }) {
    const ctx = fmt(p)
    const [ref, narrow] = useNarrow<HTMLDivElement>()
    const height = p.height ?? (narrow ? CHART_BODY_HEIGHT_NARROW : CHART_BODY_HEIGHT)
    const all = p.series
        .filter((point) => Number.isFinite(point.value) && point.value !== 0)
        .map((point, i): Slice => ({ ...point, color: paletteColor(i) }))
    const series = narrow ? topSlices(all, p.othersLabel ?? 'Otros') : all
    const total = series.reduce((sum, point) => sum + point.value, 0)
    const showShare = total > 0 && series.every((point) => point.value > 0)
    const share = new Intl.NumberFormat(p.locale, { style: 'percent', maximumFractionDigits: 1 })
    return (
        <div
            ref={ref}
            data-layout={narrow ? 'stacked' : 'row'}
            className={narrow ? 'flex flex-col gap-3' : 'flex items-center gap-3'}
            style={narrow ? undefined : { height }}
        >
            <div className={narrow ? 'relative w-full shrink-0' : 'relative h-full min-h-0 w-[44%] shrink-0'} style={narrow ? { height } : undefined}>
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <ChartTooltip ctx={ctx} />
                        <Pie
                            data={series}
                            dataKey="value"
                            nameKey="label"
                            innerRadius={p.variant === 'donut' ? '55%' : 0}
                            outerRadius="92%"
                            paddingAngle={p.variant === 'donut' ? 2 : 0}
                            stroke="var(--background, #fff)"
                            strokeWidth={2}
                        >
                            {series.map((point) => (
                                <Cell key={point.key} fill={point.color} />
                            ))}
                        </Pie>
                    </PieChart>
                </ResponsiveContainer>
                {p.variant === 'donut' && showShare ? (
                    <div className="pointer-events-none absolute inset-0 grid place-items-center text-center text-xs font-semibold tabular-nums text-foreground">
                        <span className={narrow ? 'max-w-16 truncate' : 'max-w-[42%] truncate'} title={formatWidgetValue(total, ctx)}>{formatWidgetValue(total, ctx)}</span>
                    </div>
                ) : null}
            </div>
            <ul className={narrow ? 'flex flex-col gap-2' : 'flex max-h-full min-w-0 flex-1 flex-col gap-2 overflow-y-auto pr-1'}>
                {series.map((pt) => (
                    <li key={pt.key} className="flex items-center gap-2 text-xs">
                        <span className="size-2.5 shrink-0 rounded-sm" style={{ background: pt.color }} />
                        <span className="min-w-0 break-words text-muted-foreground [overflow-wrap:anywhere]">{pt.label}</span>
                        <span className={`ml-auto shrink-0 text-right font-medium tabular-nums text-foreground ${narrow ? 'flex gap-2' : 'grid'}`}>
                            <span>{formatWidgetValue(pt.value, ctx)}</span>
                            {showShare ? <span className="font-normal text-muted-foreground">{share.format(pt.value / total)}</span> : null}
                        </span>
                    </li>
                ))}
            </ul>
        </div>
    )
}

export function PieChartBody(p: ChartBodyProps) {
    return <CircularBody {...p} variant="pie" />
}
export function DonutChartBody(p: ChartBodyProps) {
    return <CircularBody {...p} variant="donut" />
}
