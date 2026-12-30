// <DashboardFilters> — the filter bar of a dashboard: period presets (with a
// range calendar for "custom"), branch multi-select, comparison mode, a Refresh
// button with loading state, and the resolved-period label. Controlled
// (`value` / `onChange`); pair it with `useDashboardFilter` and pass the same
// filter to <DashboardGrid filter={...}>. Collapsible on phones. Built only
// from shadcn primitives (Select, Popover, Calendar, Checkbox, Input, Button).

import * as React from 'react'
import { useTranslation } from 'react-i18next'
import type { DateRange } from 'react-day-picker'
import {
    Button,
    Calendar,
    Checkbox,
    Input,
    Label,
    Popover,
    PopoverContent,
    PopoverTrigger,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@asteby/metacore-ui/primitives'
import { cn } from '@asteby/metacore-ui/lib'
import { CalendarIcon, ChevronDown, RefreshCw, SlidersHorizontal } from 'lucide-react'
import type { DashboardCompare, DashboardFilter, DashboardPreset } from './dashboard-types'
import {
    DASHBOARD_COMPARES,
    DASHBOARD_PRESETS,
    formatDashboardRange,
    formatDay,
    normalizeDashboardFilter,
    parseDay,
    resolveDashboardPeriod,
} from './dashboard-filter'

export interface DashboardBranchOption {
    id: string
    name: string
}

export interface DashboardFiltersProps {
    value: DashboardFilter
    onChange: (next: DashboardFilter) => void
    /** Branches the user can see. The selector is hidden with 1 or none. */
    branches?: ReadonlyArray<DashboardBranchOption>
    /** "Refresh" handler; the button is hidden when absent. */
    onRefresh?: () => void
    /** Shows the loading state of the Refresh button (disabled + spinner). */
    refreshing?: boolean
    /** BCP-47 locale for the period label. */
    locale?: string
    /** Presets offered (default: all). */
    presets?: ReadonlyArray<DashboardPreset>
    /** Comparison modes offered (default: all). Empty array hides the selector. */
    compares?: ReadonlyArray<DashboardCompare>
    /** Collapse the controls behind a "Filters" button below `md` (default true). */
    collapsible?: boolean
    /** Start expanded on phones (default false). */
    defaultOpen?: boolean
    /** Injectable clock (tests, SSR). */
    now?: Date
    className?: string
    /**
     * Extra props of the range calendar. Month names, weekdays and day labels
     * already follow `locale` through `Intl`; pass a date-fns `locale` only to
     * change the first day of the week (`weekStartsOn`) or the layout.
     */
    calendarProps?: Pick<React.ComponentProps<typeof Calendar>, 'locale' | 'weekStartsOn' | 'labels'>
}

function toDate(day?: string): Date | undefined {
    const d = parseDay(day)
    // Noon local keeps the picked day stable in every time zone.
    return d ? new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 12) : undefined
}

const localDay = (d: Date) => formatDay(new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())))

/** Branch lists from this size get a search box (the checkbox list gets long). */
const BRANCH_SEARCH_MIN = 8

/**
 * One labelled shadcn Select (Radix: keyboard, type-ahead, Esc, portal). The
 * trigger is named by its visible <Label> (aria-labelledby) and the list opens
 * on the trigger, so it looks the same in light and dark and on phones.
 */
function FilterSelect<T extends string>({
    id,
    label,
    value,
    onValueChange,
    options,
    className,
    onCloseAutoFocus,
}: {
    id: string
    label: string
    value: T
    onValueChange: (next: T) => void
    options: ReadonlyArray<{ value: T; label: string }>
    className?: string
    /** Radix hook: runs when the list closes, before focus returns to the trigger. */
    onCloseAutoFocus?: (e: Event) => void
}) {
    const labelId = `${id}-label`
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <Label id={labelId} htmlFor={id}>
                {label}
            </Label>
            <Select value={value} onValueChange={(v) => onValueChange(v as T)}>
                <SelectTrigger id={id} aria-labelledby={labelId} className={cn('w-full', className)}>
                    <SelectValue />
                </SelectTrigger>
                <SelectContent onCloseAutoFocus={onCloseAutoFocus}>
                    {options.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                            {o.label}
                        </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
    )
}

export function DashboardFilters({
    value,
    onChange,
    branches = [],
    onRefresh,
    refreshing = false,
    locale,
    presets = DASHBOARD_PRESETS,
    compares = DASHBOARD_COMPARES,
    collapsible = true,
    defaultOpen = false,
    now,
    className,
    calendarProps,
}: DashboardFiltersProps) {
    const { t } = useTranslation()
    const uid = React.useId()
    const filter = React.useMemo(() => normalizeDashboardFilter(value), [value])
    const period = React.useMemo(() => resolveDashboardPeriod(filter, now), [filter, now])
    const [open, setOpen] = React.useState(defaultOpen)
    const [rangeOpen, setRangeOpen] = React.useState(false)
    const [branchQuery, setBranchQuery] = React.useState('')
    const [draft, setDraft] = React.useState<DateRange | undefined>()
    // First click after opening starts a NEW range (instead of nudging the old one).
    const freshRef = React.useRef(false)
    const openRangeAfterSelect = React.useRef(false)

    const emit = (patch: Partial<DashboardFilter>) =>
        onChange(normalizeDashboardFilter({ ...filter, ...patch }))

    const presetLabel = (p: DashboardPreset) =>
        t(`dashboardFilters.presets.${p}`, { defaultValue: p })
    const compareLabelOf = (c: DashboardCompare) =>
        t(`dashboardFilters.compareOptions.${c}`, { defaultValue: c })

    const intl = (opts: Intl.DateTimeFormatOptions) => {
        try {
            return new Intl.DateTimeFormat(locale || undefined, opts)
        } catch {
            return new Intl.DateTimeFormat(undefined, opts)
        }
    }
    // Calendar texts from Intl (locale) + i18n (navigation): nothing hardcoded in English.
    const calendarI18n = {
        formatters: {
            formatCaption: (d: Date) => intl({ month: 'long', year: 'numeric' }).format(d),
            formatWeekdayName: (d: Date) => intl({ weekday: 'short' }).format(d),
        },
        labels: {
            labelDayButton: (d: Date) => intl({ dateStyle: 'full' }).format(d),
            labelGrid: (d: Date) => intl({ month: 'long', year: 'numeric' }).format(d),
            labelPrevious: () => t('dashboardFilters.prevMonth', { defaultValue: 'Previous month' }),
            labelNext: () => t('dashboardFilters.nextMonth', { defaultValue: 'Next month' }),
        },
    }
    const periodText = formatDashboardRange(period, locale)
    const comparedText = period.compare
        ? formatDashboardRange(period.compare, locale, true, Number(period.to.slice(0, 4)))
        : ''

    const selected = new Set(filter.branches ?? [])
    const knownSelected = branches.filter((b) => selected.has(b.id))
    const showBranches = branches.length > 1
    const searchBranches = branches.length >= BRANCH_SEARCH_MIN
    const needle = branchQuery.trim().toLocaleLowerCase(locale || undefined)
    const visibleBranches =
        searchBranches && needle
            ? branches.filter((b) => b.name.toLocaleLowerCase(locale || undefined).includes(needle))
            : branches
    const branchSummary =
        knownSelected.length === 0
            ? t('dashboardFilters.branchesAll', { defaultValue: 'All branches' })
            : knownSelected.length === 1
              ? knownSelected[0].name
              : t('dashboardFilters.branchesCount', { count: knownSelected.length, defaultValue: '{{count}} branches' })

    const summary = [
        // The dates say more than "Custom range".
        filter.preset === 'custom' ? periodText : presetLabel(filter.preset),
        showBranches && knownSelected.length > 0 ? branchSummary : null,
        (filter.compare ?? 'none') !== 'none' ? compareLabelOf(filter.compare!) : null,
    ]
        .filter(Boolean)
        .join(' · ')

    const onPreset = (p: DashboardPreset) => {
        if (p === 'custom') {
            // Prefill with the period on screen so the filter is always complete.
            emit({ preset: 'custom', from: filter.from ?? period.from, to: filter.to ?? period.to })
            freshRef.current = true
            setDraft({ from: toDate(filter.from ?? period.from), to: toDate(filter.to ?? period.to) })
            // Opened once the Select has closed (see onCloseAutoFocus): giving focus
            // back to the Select trigger would otherwise dismiss the popover at once.
            openRangeAfterSelect.current = true
        } else {
            setRangeOpen(false)
            emit({ preset: p })
        }
    }

    const toggleBranch = (id: string, on: boolean) => {
        const next = new Set(selected)
        if (on) next.add(id)
        else next.delete(id)
        emit({ branches: branches.filter((b) => next.has(b.id)).map((b) => b.id) })
    }

    const draftComplete = !!draft?.from && !!draft?.to
    const applyRange = () => {
        if (!draft?.from || !draft?.to) return
        emit({ preset: 'custom', from: localDay(draft.from), to: localDay(draft.to) })
        setRangeOpen(false)
    }

    const panelId = `${uid}-panel`
    const showCompare = compares.length > 0
    const fieldClass = 'flex min-w-0 flex-col gap-1.5'

    return (
        <section
            aria-label={t('dashboardFilters.label', { defaultValue: 'Dashboard filters' })}
            data-testid="dashboard-filters"
            className={cn('flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end', className)}
        >
            <div className="flex items-center gap-2 md:order-2">
                {collapsible ? (
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-11 min-w-0 flex-1 justify-between md:hidden"
                        aria-expanded={open}
                        aria-controls={panelId}
                        onClick={() => setOpen((o) => !o)}
                        data-testid="dashboard-filters-toggle"
                    >
                        <span className="flex min-w-0 items-center gap-2">
                            <SlidersHorizontal aria-hidden="true" />
                            <span className="truncate">
                                {t('dashboardFilters.toggleActive', { summary, defaultValue: 'Filters ({{summary}})' })}
                            </span>
                            {/* Same dates as the status line below, which is only read aloud while folded. */}
                            {filter.preset !== 'custom' && !open ? (
                                <span
                                    aria-hidden="true"
                                    data-testid="dashboard-filters-toggle-period"
                                    className="min-w-0 flex-1 truncate text-left text-xs font-normal tabular-nums text-muted-foreground"
                                >
                                    {periodText}
                                </span>
                            ) : null}
                        </span>
                        <ChevronDown aria-hidden="true" className={cn('transition-transform', open && 'rotate-180')} />
                    </Button>
                ) : null}
                {onRefresh ? (
                    <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={onRefresh}
                        disabled={refreshing}
                        aria-busy={refreshing}
                        className={cn(collapsible && 'shrink-0 max-md:size-11 max-md:px-0')}
                        data-testid="dashboard-filters-refresh"
                    >
                        <RefreshCw aria-hidden="true" className={cn(refreshing && 'motion-safe:animate-spin')} />
                        <span className={cn(collapsible && 'max-md:sr-only')}>
                            {refreshing
                                ? t('dashboardFilters.refreshing', { defaultValue: 'Refreshing…' })
                                : t('dashboardFilters.refresh', { defaultValue: 'Refresh' })}
                        </span>
                    </Button>
                ) : null}
            </div>

            <div
                id={panelId}
                className={cn(
                    'flex-col gap-3 md:order-1 md:flex md:flex-row md:flex-wrap md:items-end',
                    collapsible && !open ? 'hidden' : 'flex',
                )}
            >
                <FilterSelect
                    id={`${uid}-preset`}
                    label={t('dashboardFilters.period', { defaultValue: 'Period' })}
                    value={filter.preset}
                    onValueChange={onPreset}
                    onCloseAutoFocus={(e) => {
                        if (!openRangeAfterSelect.current) return
                        openRangeAfterSelect.current = false
                        e.preventDefault()
                        setRangeOpen(true)
                    }}
                    options={presets.map((p) => ({ value: p, label: presetLabel(p) }))}
                    className="md:min-w-44"
                />

                {filter.preset === 'custom' ? (
                    <div className={fieldClass}>
                        <Label htmlFor={`${uid}-range`}>{t('dashboardFilters.range', { defaultValue: 'Date range' })}</Label>
                        <Popover
                            open={rangeOpen}
                            onOpenChange={(o) => {
                                setRangeOpen(o)
                                if (o) {
                                    freshRef.current = true
                                    setDraft({ from: toDate(filter.from), to: toDate(filter.to) })
                                }
                            }}
                        >
                            <PopoverTrigger asChild>
                                <Button
                                    id={`${uid}-range`}
                                    type="button"
                                    variant="outline"
                                    className="justify-start font-normal tabular-nums"
                                    data-testid="dashboard-filters-range"
                                >
                                    <CalendarIcon aria-hidden="true" />
                                    {filter.from && filter.to
                                        ? formatDashboardRange({ from: filter.from, to: filter.to }, locale)
                                        : t('dashboardFilters.rangePlaceholder', { defaultValue: 'Pick a range' })}
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent
                                align="start"
                                className="w-auto max-w-[calc(100vw-1rem)] p-0"
                                aria-label={t('dashboardFilters.range', { defaultValue: 'Date range' })}
                            >
                                <Calendar
                                    mode="range"
                                    numberOfMonths={2}
                                    defaultMonth={draft?.from ?? toDate(filter.from)}
                                    selected={draft}
                                    formatters={calendarI18n.formatters}
                                    labels={calendarI18n.labels}
                                    onSelect={(range, picked) => {
                                        if (freshRef.current) {
                                            freshRef.current = false
                                            setDraft({ from: picked, to: undefined })
                                        } else {
                                            setDraft(range)
                                        }
                                    }}
                                    {...calendarProps}
                                />
                                <div className="flex items-center justify-between gap-2 border-t p-3">
                                    <p className="text-xs text-muted-foreground">
                                        {t('dashboardFilters.rangeHint', { defaultValue: 'Pick the first and the last day.' })}
                                    </p>
                                    <Button type="button" size="sm" disabled={!draftComplete} onClick={applyRange}>
                                        {t('dashboardFilters.rangeApply', { defaultValue: 'Apply' })}
                                    </Button>
                                </div>
                            </PopoverContent>
                        </Popover>
                    </div>
                ) : null}

                {showBranches ? (
                    <div className={fieldClass}>
                        <Label htmlFor={`${uid}-branches`}>{t('dashboardFilters.branches', { defaultValue: 'Branches' })}</Label>
                        <Popover onOpenChange={(o) => !o && setBranchQuery('')}>
                            <PopoverTrigger asChild>
                                <Button
                                    id={`${uid}-branches`}
                                    type="button"
                                    variant="outline"
                                    className="justify-between font-normal md:min-w-48"
                                    data-testid="dashboard-filters-branches"
                                >
                                    <span className="truncate">{branchSummary}</span>
                                    <ChevronDown aria-hidden="true" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent
                                align="start"
                                className="w-64 space-y-2 p-3"
                                aria-label={t('dashboardFilters.branches', { defaultValue: 'Branches' })}
                            >
                                {searchBranches ? (
                                    <Input
                                        type="search"
                                        value={branchQuery}
                                        onChange={(e) => setBranchQuery(e.target.value)}
                                        placeholder={t('dashboardFilters.branchesSearch', { defaultValue: 'Search branch' })}
                                        aria-label={t('dashboardFilters.branchesSearch', { defaultValue: 'Search branch' })}
                                    />
                                ) : null}
                                <ul className="flex max-h-64 flex-col gap-1 overflow-auto">
                                    {visibleBranches.length === 0 ? (
                                        <li className="py-2 text-center text-sm text-muted-foreground">
                                            {t('dashboardFilters.branchesEmpty', { defaultValue: 'No results' })}
                                        </li>
                                    ) : null}
                                    {visibleBranches.map((b) => (
                                        <li key={b.id} className="flex items-center gap-2 py-1">
                                            <Checkbox
                                                id={`${uid}-b-${b.id}`}
                                                checked={selected.has(b.id)}
                                                onCheckedChange={(c) => toggleBranch(b.id, c === true)}
                                            />
                                            <Label htmlFor={`${uid}-b-${b.id}`} className="min-w-0 flex-1 truncate font-normal">
                                                {b.name}
                                            </Label>
                                        </li>
                                    ))}
                                </ul>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="w-full"
                                    disabled={knownSelected.length === 0}
                                    onClick={() => emit({ branches: [] })}
                                >
                                    {t('dashboardFilters.branchesClear', { defaultValue: 'Clear selection' })}
                                </Button>
                            </PopoverContent>
                        </Popover>
                    </div>
                ) : null}

                {showCompare ? (
                    <FilterSelect
                        id={`${uid}-compare`}
                        label={t('dashboardFilters.compare', { defaultValue: 'Compare' })}
                        value={filter.compare ?? 'none'}
                        onValueChange={(c) => emit({ compare: c })}
                        options={compares.map((c) => ({ value: c, label: compareLabelOf(c) }))}
                        className="md:min-w-48"
                    />
                ) : null}

            </div>

            <p
                role="status"
                data-testid="dashboard-filters-period"
                className={cn(
                    'text-sm tabular-nums text-muted-foreground md:order-3 md:basis-full',
                    // Phones, folded: the toggle already shows the dates; one row in total.
                    collapsible && !open && 'max-md:sr-only',
                )}
            >
                {t('dashboardFilters.periodLabel', { range: periodText, defaultValue: 'Period: {{range}}' })}
                {comparedText ? (
                    <>
                        {' · '}
                        {t('dashboardFilters.comparedTo', { range: comparedText, defaultValue: 'vs {{range}}' })}
                    </>
                ) : null}
            </p>
        </section>
    )
}
