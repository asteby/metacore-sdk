// MultiCurrencyStat — money KPI card when the rows span SEVERAL currencies. One
// line per currency (scope currency first, then largest to smallest), each
// formatted in ITS OWN currency; currencies are never converted or summed. A
// per-branch breakdown (shadcn Popover: keyboard, focus and screen reader) shows
// each branch's value per currency. Moved up from Ops (features/dashboard).

import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Popover, PopoverContent, PopoverTrigger } from '@asteby/metacore-ui/primitives'
import { formatAmount } from '@asteby/metacore-lib/intl-format'
import { ChevronDown } from 'lucide-react'
import type { DashboardWidgetSpec } from '../dashboard-types'
import {
    branchGroups,
    currencyLines,
    unknownCurrencyScope,
    type BranchValue,
    type CurrencyValue,
} from '../currency-breakdown'
import { WidgetCard } from './widget-card'
import { WidgetDelta } from './delta'

/**
 * Amount in ITS currency. No code (rows without currency) is a plain number:
 * a currency is never invented for it. An unknown code never breaks:
 * `<amount> <CODE>`.
 */
export function formatLineAmount(value: number | undefined, code: string, locale?: string): string {
    if (typeof value !== 'number' || Number.isNaN(value)) return '—'
    return formatAmount(value, { currency: code || undefined, locale, fractionDigits: code ? undefined : 2 })
}

export interface MultiCurrencyStatProps {
    spec: DashboardWidgetSpec
    byCurrency: readonly CurrencyValue[]
    byBranch?: readonly BranchValue[]
    /** Scope currency (first line; where a currency-less group lands). */
    scopeCurrency?: string
    locale?: string
    /** Compared period (`01/10–31/10`) shown under each line's delta. */
    compareLabel?: string
    /** Slot at the card header (e.g. the fixed badge). */
    headerExtra?: React.ReactNode
}

export function MultiCurrencyStat({
    spec,
    byCurrency,
    byBranch,
    scopeCurrency,
    locale,
    compareLabel,
    headerExtra,
}: MultiCurrencyStatProps) {
    const { t } = useTranslation()
    // With per-branch detail ("all branches") currency-less rows stay apart.
    const unknownScope = unknownCurrencyScope(byBranch, scopeCurrency)
    const lines = currencyLines(byCurrency, scopeCurrency, unknownScope)
    const groups = branchGroups(byBranch, lines, unknownScope)
    const noCurrency = t('dashboardWidget.noCurrency', { defaultValue: 'No currency' })
    const hasDetail = groups.some((g) => g.cells.length > 0)
    const label = t('dashboardWidget.currenciesUnconverted', {
        count: lines.length,
        defaultValue: '{{count}} currencies · not converted',
    })

    return (
        <WidgetCard
            data-testid={`widget-${spec.key}`}
            title={spec.title}
            subtitle={spec.subtitle}
            icon={spec.icon}
            accent={spec.accent}
            headerExtra={headerExtra}
        >
            <div className="flex flex-col gap-1.5" data-testid={`widget-${spec.key}-currencies`}>
                <ul aria-label={label} className="flex flex-col gap-1.5">
                    {lines.map((line, i) => (
                        <li key={line.currency} data-currency={line.currency} className="flex flex-wrap items-baseline gap-x-2">
                            <span
                                className={
                                    i === 0
                                        ? 'text-[2rem] font-semibold leading-none tabular-nums tracking-tight text-foreground'
                                        : 'text-xl font-medium leading-tight tabular-nums text-foreground/90'
                                }
                            >
                                {formatLineAmount(line.value, line.currency, locale)}
                            </span>
                            {line.currency ? null : <span className="text-xs text-muted-foreground">{noCurrency}</span>}
                            {typeof line.delta === 'number' ? (
                                <WidgetDelta delta={line.delta} locale={locale} compareLabel={compareLabel} />
                            ) : null}
                        </li>
                    ))}
                </ul>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                    <span data-testid={`widget-${spec.key}-unconverted`}>{label}</span>
                    {hasDetail ? (
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="h-6 gap-1 px-1.5 text-xs"
                                    aria-label={t('dashboardWidget.byBranchLabel', {
                                        title: spec.title,
                                        defaultValue: '{{title}}: see the breakdown by branch',
                                    })}
                                >
                                    {t('dashboardWidget.byBranch', { defaultValue: 'By branch' })}
                                    <ChevronDown className="h-3 w-3" aria-hidden="true" />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent
                                align="start"
                                className="w-72 space-y-3"
                                aria-label={t('dashboardWidget.byBranch', { defaultValue: 'By branch' })}
                                data-testid={`widget-${spec.key}-branches`}
                            >
                                <p className="text-xs text-muted-foreground">
                                    {t('dashboardWidget.byBranchNote', {
                                        defaultValue: 'Each amount is in its own currency; they are not converted.',
                                    })}
                                </p>
                                {groups.map((g) => (
                                    <section key={g.currency} aria-label={g.currency || noCurrency} className="space-y-1">
                                        <h4 className="text-xs font-semibold tracking-wide text-muted-foreground">
                                            {g.currency || noCurrency}
                                        </h4>
                                        <dl className="space-y-1">
                                            {g.cells.map((c) => (
                                                <div key={c.branch_id || 'none'} className="flex items-baseline justify-between gap-3 text-sm">
                                                    <dt className="min-w-0 truncate">
                                                        {c.name ||
                                                            (c.branch_id
                                                                ? t('dashboardWidget.branchUnnamed', { defaultValue: 'Branch' })
                                                                : t('dashboardWidget.noBranch', { defaultValue: 'No branch' }))}
                                                    </dt>
                                                    <dd className="tabular-nums">{formatLineAmount(c.value, g.currency, locale)}</dd>
                                                </div>
                                            ))}
                                        </dl>
                                    </section>
                                ))}
                            </PopoverContent>
                        </Popover>
                    ) : null}
                </div>
            </div>
        </WidgetCard>
    )
}
