// Body of one record card in the mobile list. Columns that declare a
// `card_role` become a readable card (title + status on top, subtitle,
// figures in a grid). A model that declares none gets the roles guessed
// (`inferCardRoles`). What is left are «label: value» rows: empty ones are
// skipped and at most 4 show until the user asks for the rest. A view profile
// (view-levels.ts) says which columns show, which wait behind «Ver más» and in
// which order.

import { useMemo, type MouseEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { flexRender, type Cell, type Row, type VisibilityState } from '@tanstack/react-table'
import { columnCardRole, inferCardRoles, isCardImageColumn, type CardRole } from './card-roles'
import { getNestedValue, styleCfg } from './dynamic-columns-helpers'
import { isSystemActorColumn, lifecycleStageField, resolveRelationLabel } from './dynamic-columns'
import { holdsViewData, isEmptyViewValue } from './form-field-visibility'
import { columnCardLevel } from './column-visibility'
import { hasViewProfile, sortByViewOrder } from './view-levels'
import type { ColumnDefinition, TableMetadata } from './types'

/** Label/value rows a card shows before «Ver más». */
const MAX_ROWS = 4

type CellMeta = { label?: string; cardRole?: CardRole }

function cellLabel(cell: Cell<any, unknown>): string {
    const meta = cell.column.columnDef.meta as CellMeta | undefined
    const header = cell.column.columnDef.header
    // The human label lives in columnDef.meta.label (attached by the column
    // factory); the header is rarely a string, and falling back to column.id
    // would show raw keys on the card.
    return meta?.label ?? (typeof header === 'string' ? header : cell.column.id)
}

const declaredRole = (cell: Cell<any, unknown>): CardRole | undefined =>
    (cell.column.columnDef.meta as CellMeta | undefined)?.cardRole

const render = (cell: Cell<any, unknown>) => flexRender(cell.column.columnDef.cell, cell.getContext())

/** What the card needs to know about the columns; the same for every row of a list. */
export interface MobileCardLayout {
    columns: ReadonlyMap<string, ColumnDefinition>
    inferred: ReadonlyMap<string, CardRole>
    /** Set by a view profile: the card picks its own cells instead of the list's visible ones. */
    profile?: {
        /** Every column of the model that the list knows. */
        declared: ReadonlySet<string>
        /** Columns behind «Ver más». */
        secondary: ReadonlySet<string>
        /** Column keys in the order of the card. */
        order: ReadonlyMap<string, number>
        /** Label/value rows shown at first. */
        maxRows: number
    }
}

/** Marked by the host in every model: they do not say somebody shaped this card. */
const TECHNICAL = new Set(['external_id', 'guard_version', 'translations', 'metadata', 'updated_at'])

/**
 * `visibleColumns`: the model columns the list is showing right now (memoize it).
 * With a view profile pass every column of the list: the card has its own level.
 */
export function useMobileCardLayout(
    visibleColumns: readonly ColumnDefinition[],
    metadata: Pick<TableMetadata, 'title_field' | 'view_profile'> | null | undefined,
): MobileCardLayout {
    const titleField = metadata?.title_field
    const stageField = lifecycleStageField(metadata)
    const view = metadata?.view_profile
    return useMemo(() => {
        const hints = { titleField, stageField }
        if (!hasViewProfile({ view_profile: view })) {
            return { columns: new Map(visibleColumns.map((c) => [c.key, c])), inferred: inferCardRoles(visibleColumns, hints) }
        }
        const meta = { view_profile: view }
        const onCard = sortByViewOrder(visibleColumns.filter((c) => columnCardLevel(c, meta) !== 'off'), 'card', meta)
        const secondary = new Set(onCard.filter((c) => columnCardLevel(c, meta) === 'secondary').map((c) => c.key))
        const shaped = visibleColumns.some((c) => !TECHNICAL.has(c.key) && columnCardLevel(c, meta) !== 'main' && columnCardRole(c) !== 'hidden')
        return {
            columns: new Map(onCard.map((c) => [c.key, c])),
            inferred: inferCardRoles(onCard.filter((c) => !secondary.has(c.key)), hints),
            profile: {
                declared: new Set(visibleColumns.map((c) => c.key)),
                secondary,
                order: new Map(onCard.map((c, i) => [c.key, i])),
                maxRows: shaped ? Infinity : MAX_ROWS,
            },
        }
    }, [visibleColumns, titleField, stageField, view])
}

/** The cells a card draws. `hidden`: columns the user hid by hand, which leave the card too. */
export function cardCells(row: Row<any>, layout: MobileCardLayout, hidden?: VisibilityState): Cell<any, unknown>[] {
    const { profile } = layout
    if (!profile) return row.getVisibleCells()
    const cells = row.getAllCells().filter(({ column }) =>
        // What the model does not declare (host extras, actions) follows the list.
        profile.declared.has(column.id) ? profile.order.has(column.id) && hidden?.[column.id] !== false : column.getIsVisible(),
    )
    const at = (c: Cell<any, unknown>) => profile.order.get(c.column.id) ?? profile.order.size
    return cells.map((c, i) => [c, i] as const).sort(([a, i], [b, j]) => at(a) - at(b) || i - j).map(([c]) => c)
}

const isYesNo = (col: ColumnDefinition | undefined): boolean => (col?.cellStyle || col?.type) === 'boolean'

const AVATAR_CELLS = ['avatar', 'user', 'search', 'initial', 'initials']

/**
 * The cell would only paint a dash. A column that takes its text from somewhere
 * else (a relation, an avatar, a link with its own fields) is looked up there;
 * when in doubt the row stays.
 */
function isEmptyCell(col: ColumnDefinition | undefined, row: any): boolean {
    if (!col || !isEmptyViewValue(getNestedValue(row, col.key))) return false
    const kind = String(col.cellStyle ?? col.type)
    const namePath = String(styleCfg(col, 'name_field', 'nameField') || col.tooltip || col.displayField || col.key)
    if (isSystemActorColumn(kind, col.key, namePath)) return false // «Sistema» is a value
    if (AVATAR_CELLS.includes(kind)) return isEmptyViewValue(getNestedValue(row, namePath))
    if (kind === 'reference' || col.relationPath || styleCfg(col, 'url_field', 'urlField') || styleCfg(col, 'also')) return false
    if (kind === 'image') return !(Array.isArray(row?.media) && row.media.length > 0)
    if (col.ref || kind === 'relation' || kind === 'image_stack') return resolveRelationLabel(col, row) === ''
    return true
}

export function MobileRecordCardBody({
    cells,
    clickable,
    layout,
    expanded = false,
    onToggleExpanded,
}: {
    cells: Cell<any, unknown>[]
    /** The card opens the record: the actions menu must not trigger it. */
    clickable?: boolean
    layout: MobileCardLayout
    /** Shows every row. Owned by the list: a virtualized card unmounts off screen. */
    expanded?: boolean
    onToggleExpanded?: () => void
}) {
    const { t } = useTranslation()
    const actionsCell = cells.find((c) => c.column.id === 'actions')
    const dataCells = cells.filter((c) => c.column.id !== 'actions' && c.column.id !== 'select')
    const secondary = layout.profile?.secondary
    // A role declared anywhere (a host column too) turns the guess off.
    const guess = !dataCells.some(declaredRole)
    const roleOf = (c: Cell<any, unknown>) => {
        // Behind «Ver más», or kept out of the card by its role until the profile
        // asked for it: a plain row.
        if (secondary?.has(c.column.id)) return undefined
        const role = declaredRole(c)
        if (role === 'hidden' && layout.profile?.order.has(c.column.id)) return undefined
        return role ?? (guess ? layout.inferred.get(c.column.id) : undefined)
    }
    const withRole = (role: CardRole) => dataCells.filter((c) => roleOf(c) === role)
    const columnOf = (c: Cell<any, unknown>) => layout.columns.get(c.column.id)
    const isEmpty = (c: Cell<any, unknown>) => isEmptyCell(columnOf(c), c.row.original)
    // A yes/no still at its default says nothing.
    const isQuiet = (c: Cell<any, unknown>) => {
        const col = columnOf(c)
        return !!col && isYesNo(col) && !holdsViewData({ ...col, type: 'boolean' }, getNestedValue(c.row.original, col.key))
    }

    const title = withRole('title')
    const subtitle = withRole('subtitle')
    // «Activo ✓ Sí» reads as a field: it shares the subtitle's line and leaves
    // the width of the head to the title.
    const statuses = withRole('status')
    const flags = subtitle.length > 0 ? statuses.filter((c) => isYesNo(columnOf(c))) : []
    const status = statuses.filter((c) => !flags.includes(c))
    const metrics = withRole('metric').filter((c) => !guess || !isEmpty(c))
    const plain = dataCells.filter((c) => !secondary?.has(c.column.id) && roleOf(c) === undefined && !isEmpty(c))
    const image = plain.find((c) => {
        const col = columnOf(c)
        return !!col && isCardImageColumn(col)
    })
    const rows = plain.filter((c) => c !== image)
    const maxRows = layout.profile?.maxRows ?? MAX_ROWS
    const more = secondary?.size ? dataCells.filter((c) => secondary.has(c.column.id) && !isEmpty(c) && !isQuiet(c)) : []
    const shownRows = expanded ? [...rows, ...more] : rows.slice(0, maxRows)

    const renderStatus = (c: Cell<any, unknown>) => (
        <div key={c.id} className='flex shrink-0 items-center gap-1.5'>
            {/* A bare «Sí» says nothing: a yes/no keeps its label. */}
            {isYesNo(columnOf(c)) && <span className='text-xs text-muted-foreground'>{cellLabel(c)}</span>}
            {render(c)}
        </div>
    )

    return (
        <>
            {(title.length > 0 || status.length > 0 || image || actionsCell) && (
                <div className='flex items-start justify-between gap-3' data-card-zone='head'>
                    {image && (
                        <div
                            className='size-11 shrink-0 overflow-hidden rounded-md [&>div]:size-full'
                            data-card-zone='image'
                        >
                            {render(image)}
                        </div>
                    )}
                    {title.length > 0 ? (
                        <div
                            role='heading'
                            aria-level={3}
                            className='min-w-0 flex-1 break-words text-base font-semibold [&_.truncate]:whitespace-normal'
                        >
                            {title.map((c) => (
                                <div key={c.id}>{render(c)}</div>
                            ))}
                        </div>
                    ) : (
                        <span className='flex-1' />
                    )}
                    <div className='flex shrink-0 flex-col items-end gap-1 empty:hidden [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal'>
                        {status.map(renderStatus)}
                    </div>
                    {actionsCell && (
                        // The negative margins keep 44px targets without making the
                        // head taller than its title line.
                        <div
                            className='-my-2.5 -mr-2 shrink-0 empty:hidden [&_button]:size-11'
                            data-card-zone='actions'
                            onClick={clickable ? (e: MouseEvent) => e.stopPropagation() : undefined}
                        >
                            {render(actionsCell)}
                        </div>
                    )}
                </div>
            )}
            {subtitle.map((c, i) => (
                <div key={c.id} className='flex items-center justify-between gap-3'>
                    <div className='min-w-0 flex-1 break-words text-sm text-muted-foreground' data-card-zone='subtitle'>
                        {render(c)}
                    </div>
                    {i === 0 && flags.map(renderStatus)}
                </div>
            ))}
            {shownRows.map((cell) => (
                <div key={cell.id} className='flex items-start justify-between gap-3 text-sm' data-card-zone='row'>
                    <span className='shrink-0 text-muted-foreground'>{cellLabel(cell)}</span>
                    {/* overflow-hidden + wrapped badges: a long badge (nowrap by
                        default) cannot shrink and would widen the whole page on
                        mobile. Inside the card it may wrap and fill the width. */}
                    <span className='min-w-0 overflow-hidden break-words text-right font-medium [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal [&_[data-slot=badge]]:text-start'>
                        {render(cell)}
                    </span>
                </div>
            ))}
            {rows.length + more.length > Math.min(rows.length, maxRows) && onToggleExpanded && (
                <button
                    type='button'
                    className='min-h-11 self-start text-sm font-medium text-primary'
                    aria-expanded={expanded}
                    onClick={(e: MouseEvent) => {
                        // The card itself opens the record.
                        e.stopPropagation()
                        onToggleExpanded()
                    }}
                >
                    {expanded
                        ? t('dynamic.card_show_less', { defaultValue: 'Ver menos' })
                        : t('dynamic.card_show_more', { defaultValue: 'Ver más' })}
                </button>
            )}
            {metrics.length === 1 && (
                // A lone figure reads as one more line, not as a grid with a hole.
                <dl className='m-0 flex items-baseline justify-between gap-3 text-sm' data-card-zone='metrics'>
                    <dt className='min-w-0 break-words text-muted-foreground'>{cellLabel(metrics[0])}</dt>
                    <dd className='m-0 shrink-0 max-w-[60%] break-words text-right font-semibold tabular-nums'>{render(metrics[0])}</dd>
                </dl>
            )}
            {metrics.length > 1 && (
                <dl
                    className='m-0 grid grid-cols-2 gap-x-3 gap-y-1 border-t pt-2 text-sm sm:grid-cols-3'
                    data-card-zone='metrics'
                >
                    {metrics.map((cell) => (
                        <div key={cell.id} className='min-w-0'>
                            <dt className='text-xs text-muted-foreground'>{cellLabel(cell)}</dt>
                            <dd className='m-0 break-words font-semibold tabular-nums [&_.text-right]:text-left'>{render(cell)}</dd>
                        </div>
                    ))}
                </dl>
            )}
        </>
    )
}
