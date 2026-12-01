// Delta and "fixed" chrome of a dashboard widget under a dashboard filter.
// The direction is never carried by colour alone: a glyph + the percentage are
// visible, and a full sentence ("Up 14.2% compared with 01/10-31/10") is read by
// screen readers.

import * as React from 'react'
import { useTranslation } from 'react-i18next'
import { DeltaChip } from './widget-card'
import { formatDelta } from './widget-format'

export function WidgetDelta({
    delta,
    locale,
    compareLabel,
}: {
    delta: number
    locale?: string
    /** Compared period, already formatted (`01/10–31/10`). */
    compareLabel?: string
}) {
    const { t } = useTranslation()
    const magnitude = new Intl.NumberFormat(locale || undefined, {
        style: 'percent',
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
    }).format(Math.abs(delta))
    const change =
        delta > 0
            ? t('dashboardWidget.deltaUp', { value: magnitude, defaultValue: 'Up {{value}}' })
            : delta < 0
              ? t('dashboardWidget.deltaDown', { value: magnitude, defaultValue: 'Down {{value}}' })
              : t('dashboardWidget.deltaFlat', { defaultValue: 'No change' })
    const label = compareLabel
        ? t('dashboardWidget.deltaAria', {
              change,
              range: compareLabel,
              defaultValue: '{{change}} compared with {{range}}',
          })
        : t('dashboardWidget.deltaAriaNoRange', {
              change,
              defaultValue: '{{change}} compared with the previous period',
          })
    return (
        <span className="inline-flex flex-col items-end gap-0.5" data-testid="widget-delta">
            <DeltaChip delta={delta} text={formatDelta(delta, locale)} label={label} />
            {compareLabel ? (
                <span aria-hidden="true" className="text-[11px] leading-none tabular-nums text-muted-foreground">
                    {t('dashboardWidget.vs', { range: compareLabel, defaultValue: 'vs {{range}}' })}
                </span>
            ) : null}
        </span>
    )
}

/** Badge of a widget that ignores the dashboard period (`params.period_override === false`). */
export function FixedBadge() {
    const { t } = useTranslation()
    return (
        <span
            data-testid="widget-fixed"
            className="inline-flex items-center rounded-full border border-border px-2 py-0.5 text-xs font-medium text-muted-foreground"
        >
            {t('dashboardWidget.fixed', { defaultValue: 'Fixed' })}
            <span className="sr-only">. {t('dashboardWidget.fixedHint', { defaultValue: 'This widget ignores the period filter.' })}</span>
        </span>
    )
}
