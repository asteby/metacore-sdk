// Body of one record card in the mobile list. Columns that declare a
// `card_role` become a readable card (title + status on top, subtitle,
// figures in a grid); the rest — and every column of a model that declares no
// role — stay as «label: value» rows, exactly as before.

import type { MouseEvent } from 'react'
import { flexRender, type Cell } from '@tanstack/react-table'
import type { CardRole } from './card-roles'

type CellMeta = { label?: string; cardRole?: CardRole }

function cellLabel(cell: Cell<any, unknown>): string {
    const meta = cell.column.columnDef.meta as CellMeta | undefined
    const header = cell.column.columnDef.header
    // The human label lives in columnDef.meta.label (attached by the column
    // factory); the header is rarely a string, and falling back to column.id
    // would show raw keys on the card.
    return meta?.label ?? (typeof header === 'string' ? header : cell.column.id)
}

const roleOf = (cell: Cell<any, unknown>): CardRole | undefined =>
    (cell.column.columnDef.meta as CellMeta | undefined)?.cardRole

const render = (cell: Cell<any, unknown>) => flexRender(cell.column.columnDef.cell, cell.getContext())

export function MobileRecordCardBody({
    cells,
    clickable,
}: {
    cells: Cell<any, unknown>[]
    /** The card opens the record: the actions menu must not trigger it. */
    clickable?: boolean
}) {
    const actionsCell = cells.find((c) => c.column.id === 'actions')
    const dataCells = cells.filter((c) => c.column.id !== 'actions' && c.column.id !== 'select')
    const withRole = (role: CardRole) => dataCells.filter((c) => roleOf(c) === role)

    const title = withRole('title')
    const status = withRole('status')
    const subtitle = withRole('subtitle')
    const metrics = withRole('metric')
    const rows = dataCells.filter((c) => roleOf(c) === undefined)

    return (
        <>
            {(title.length > 0 || status.length > 0) && (
                <div className='flex items-start justify-between gap-3' data-card-zone='head'>
                    <div role='heading' aria-level={3} className='min-w-0 break-words text-base font-semibold'>
                        {title.map((c) => (
                            <div key={c.id}>{render(c)}</div>
                        ))}
                    </div>
                    <div className='flex shrink-0 flex-col items-end gap-1 [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal'>
                        {status.map((c) => (
                            <div key={c.id}>{render(c)}</div>
                        ))}
                    </div>
                </div>
            )}
            {subtitle.map((c) => (
                <div key={c.id} className='min-w-0 break-words text-sm text-muted-foreground' data-card-zone='subtitle'>
                    {render(c)}
                </div>
            ))}
            {rows.map((cell) => (
                <div key={cell.id} className='flex items-start justify-between gap-3 text-sm'>
                    <span className='shrink-0 text-muted-foreground'>{cellLabel(cell)}</span>
                    {/* overflow-hidden + wrapped badges: a long badge (nowrap by
                        default) cannot shrink and would widen the whole page on
                        mobile. Inside the card it may wrap and fill the width. */}
                    <span className='min-w-0 overflow-hidden break-words text-right font-medium [&_[data-slot=badge]]:max-w-full [&_[data-slot=badge]]:whitespace-normal [&_[data-slot=badge]]:text-start'>
                        {render(cell)}
                    </span>
                </div>
            ))}
            {metrics.length > 0 && (
                <dl
                    className='m-0 grid grid-cols-2 gap-x-3 gap-y-1 border-t pt-2 text-sm sm:grid-cols-3'
                    data-card-zone='metrics'
                >
                    {metrics.map((cell) => (
                        <div key={cell.id} className='min-w-0'>
                            <dt className='text-xs text-muted-foreground'>{cellLabel(cell)}</dt>
                            <dd className='m-0 break-words font-semibold tabular-nums'>{render(cell)}</dd>
                        </div>
                    ))}
                </dl>
            )}
            {actionsCell && (
                <div
                    className='flex justify-end border-t pt-2'
                    onClick={clickable ? (e: MouseEvent) => e.stopPropagation() : undefined}
                >
                    {render(actionsCell)}
                </div>
            )}
        </>
    )
}
