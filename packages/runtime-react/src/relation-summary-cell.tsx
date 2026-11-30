// Relation summary cell — the list cell of a column the kernel fills with a short summary of a one_to_many
// relation (`cellStyle: relation_summary`, manifest `relations[].summary`): the products of an order.
// Served value: { items: string[], total, more, text }. Presentational and host-agnostic; the same cell renders
// in the table and in the mobile record card (the card flexRenders the column's cell).
import * as React from 'react'
import { Badge } from '@asteby/metacore-ui/primitives'

export interface RelationSummaryValue {
    items: string[]
    total: number
    more: number
    text: string
}

/** Parses the served value defensively: anything that is not the contract is «no summary». */
export function parseRelationSummary(value: unknown): RelationSummaryValue | null {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null
    const v = value as Record<string, unknown>
    if (!Array.isArray(v.items)) return null
    const items = v.items.filter((i): i is string => typeof i === 'string' && i.trim() !== '')
    const total = Number.isFinite(Number(v.total)) ? Number(v.total) : items.length
    const more = Number.isFinite(Number(v.more)) ? Math.max(0, Number(v.more)) : Math.max(0, total - items.length)
    return { items, total, more, text: typeof v.text === 'string' ? v.text : items.join(', ') }
}

export interface RelationSummaryCellProps {
    value: unknown
    /** i18n lookup; the «+N más» label uses key `datatable.relation_summary_more` with `{{count}}`. */
    t?: (key: string, opts?: Record<string, unknown>) => string
    /** Accessible name of the list (the column label). */
    label?: string
}

export const RelationSummaryCell: React.FC<RelationSummaryCellProps> = ({ value, t, label }) => {
    const s = parseRelationSummary(value)
    // Nothing to show: no items and nothing beyond them. (items empty with more > 0 still says «y N más».)
    if (!s || (s.items.length === 0 && s.more === 0)) return <span className="text-muted-foreground">-</span>
    const moreText = t
        ? t('datatable.relation_summary_more', { count: s.more, defaultValue: 'y {{count}} más' })
        : `y ${s.more} más`
    // Every shown item is real text in the DOM (reachable by keyboard and screen readers); the list is named
    // after the column header.
    return (
        <ul
            className="m-0 flex max-w-[320px] list-none flex-wrap items-center gap-1 p-0"
            aria-label={label}
            data-relation-summary
        >
            {s.items.map((item, i) => (
                <li key={`${i}-${item}`} className="min-w-0">
                    <Badge variant="secondary" className="max-w-full whitespace-normal break-words font-normal">
                        {item}
                    </Badge>
                </li>
            ))}
            {s.more > 0 && (
                // Same overflow pill as ChipsCell.
                <li
                    className="rounded-full bg-muted px-1.5 py-0 text-[10px] font-medium text-muted-foreground"
                    data-relation-summary-more
                >
                    {moreText.includes('{{count}}') ? moreText.replace('{{count}}', String(s.more)) : moreText}
                </li>
            )}
        </ul>
    )
}
