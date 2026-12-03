import { useId, useMemo, useState } from 'react'
import { Badge, Button, cn } from '@asteby/metacore-ui'
import { useFeedsUi, type FeedsUiProps } from '../context'
import type { RunPlan, SinkChange } from '../types'

export type PlanDiffFilter = 'all' | 'changed' | 'unknown' | 'missing' | 'issues'

export interface PlanDiffTableProps extends FeedsUiProps {
  /** RunPlan returned by `dry-run` or `getRun`. */
  plan?: RunPlan
  /** Shows a loading skeleton/message while computing a simulation. */
  loading?: boolean
  /** Initial page size before showing the "Show more" button. Defaults to 25. */
  pageSize?: number
  className?: string
}

interface DiffDisplayRow {
  id: string
  key: string
  warehouse: string
  oldVal: string
  newVal: string
  delta?: number
  action: string
  kind: 'changed' | 'unknown' | 'missing' | 'issue'
  detail?: string
}

function fmtCell(v: unknown): string {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

function buildRows(plan: RunPlan | undefined): DiffDisplayRow[] {
  if (!plan) return []
  const out: DiffDisplayRow[] = []
  const sp = plan.sink_plan

  if (sp?.changes) {
    sp.changes.forEach((c: SinkChange, idx: number) => {
      out.push({
        id: `chg-${c.key}-${c.warehouse ?? c.field ?? idx}-${idx}`,
        key: c.key,
        warehouse: c.warehouse ?? c.field ?? '—',
        oldVal: fmtCell(c.old),
        newVal: fmtCell(c.new),
        delta: c.delta,
        action: c.action,
        kind: 'changed',
        detail: c.reason,
      })
    })
  }

  if (sp?.unknown_skus) {
    sp.unknown_skus.forEach((sku, idx) => {
      out.push({
        id: `unk-${sku}-${idx}`,
        key: sku,
        warehouse: '—',
        oldVal: '—',
        newVal: '—',
        action: 'unknown',
        kind: 'unknown',
      })
    })
  }

  if (sp?.missing_skus) {
    sp.missing_skus.forEach((sku, idx) => {
      out.push({
        id: `mis-${sku}-${idx}`,
        key: sku,
        warehouse: '—',
        oldVal: '—',
        newVal: '0',
        action: 'missing',
        kind: 'missing',
      })
    })
  }

  if (plan.issues) {
    plan.issues.forEach((iss, idx) => {
      out.push({
        id: `iss-${iss.row}-${idx}`,
        key: `#${iss.row}`,
        warehouse: iss.column ?? '—',
        oldVal: '—',
        newVal: '—',
        action: iss.code,
        kind: 'issue',
        detail: iss.message,
      })
    })
  }

  return out
}

const searchCls =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50'

/**
 * Filterable, searchable diff table for a `RunPlan`, displaying summary stats,
 * per-SKU/warehouse deltas, unknown/missing SKUs, and row issues.
 */
export function PlanDiffTable({ plan, loading = false, pageSize = 25, className, ...ui }: PlanDiffTableProps) {
  const { t } = useFeedsUi(ui)
  const searchId = useId()
  const [filter, setFilter] = useState<PlanDiffFilter>('all')
  const [search, setSearch] = useState('')
  const [shown, setShown] = useState(pageSize)

  const allRows = useMemo(() => buildRows(plan), [plan])

  const counts = useMemo(() => {
    let changed = 0
    let unknown = 0
    let missing = 0
    let issues = 0
    for (const r of allRows) {
      if (r.kind === 'changed') changed++
      else if (r.kind === 'unknown') unknown++
      else if (r.kind === 'missing') missing++
      else if (r.kind === 'issue') issues++
    }
    return { all: allRows.length, changed, unknown, missing, issues }
  }, [allRows])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return allRows.filter((r) => {
      if (filter === 'changed' && r.kind !== 'changed') return false
      if (filter === 'unknown' && r.kind !== 'unknown') return false
      if (filter === 'missing' && r.kind !== 'missing') return false
      if (filter === 'issues' && r.kind !== 'issue') return false
      if (!q) return true
      return (
        r.key.toLowerCase().includes(q) ||
        r.warehouse.toLowerCase().includes(q) ||
        r.action.toLowerCase().includes(q) ||
        (r.detail?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [allRows, filter, search])

  if (loading) {
    return (
      <div className={cn('rounded-lg border bg-card p-6 text-center text-sm text-muted-foreground', className)} role='status'>
        {t('feeds.diff.loading')}
      </div>
    )
  }

  const totalRows = plan?.row_count ?? plan?.sink_plan?.total_rows ?? 0
  const changedRows = plan?.sink_plan?.changed_rows ?? counts.changed
  const unchangedRows = plan?.sink_plan?.unchanged_rows ?? Math.max(0, totalRows - changedRows)
  const unknownCount = plan?.sink_plan?.unknown_skus?.length ?? counts.unknown
  const invalidCount = plan?.invalid_rows ?? 0

  const filterButtons: { id: PlanDiffFilter; label: string }[] = [
    { id: 'all', label: t('feeds.diff.filter.all', { n: counts.all }) },
    { id: 'changed', label: t('feeds.diff.filter.changed', { n: counts.changed }) },
    { id: 'unknown', label: t('feeds.diff.filter.unknown', { n: counts.unknown }) },
    { id: 'missing', label: t('feeds.diff.filter.missing', { n: counts.missing }) },
    { id: 'issues', label: t('feeds.diff.filter.issues', { n: counts.issues }) },
  ]

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {plan ? (
        <dl className='m-0 grid grid-cols-2 gap-2 sm:grid-cols-5'>
          <StatTile label={t('feeds.diff.stat.total')} value={totalRows} />
          <StatTile label={t('feeds.diff.stat.changed')} value={changedRows} />
          <StatTile label={t('feeds.diff.stat.unchanged')} value={unchangedRows} />
          <StatTile label={t('feeds.diff.stat.unknown')} value={unknownCount} warn={unknownCount > 0} />
          <StatTile label={t('feeds.diff.stat.invalid')} value={invalidCount} warn={invalidCount > 0} />
        </dl>
      ) : null}

      <div className='flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between'>
        <div className='flex flex-wrap gap-1.5' role='group' aria-label={t('feeds.diff.filter.label')}>
          {filterButtons.map((b) => (
            <Button
              key={b.id}
              type='button'
              size='sm'
              variant={filter === b.id ? 'default' : 'outline'}
              aria-pressed={filter === b.id}
              onClick={() => {
                setFilter(b.id)
                setShown(pageSize)
              }}
            >
              {b.label}
            </Button>
          ))}
        </div>

        <div className='w-full sm:max-w-xs'>
          <label htmlFor={searchId} className='sr-only'>
            {t('feeds.diff.search')}
          </label>
          <input
            id={searchId}
            type='search'
            className={searchCls}
            placeholder={t('feeds.diff.search')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setShown(pageSize)
            }}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className='m-0 rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground'>
          {t('feeds.diff.empty')}
        </p>
      ) : (
        <div className='overflow-x-auto rounded-lg border bg-card'>
          <table className='w-full border-collapse text-sm'>
            <thead>
              <tr className='border-b bg-muted/40 text-left text-xs text-muted-foreground'>
                <th scope='col' className='px-3 py-2 font-medium'>
                  {t('feeds.diff.col.key')}
                </th>
                <th scope='col' className='px-3 py-2 font-medium'>
                  {t('feeds.diff.col.warehouse')}
                </th>
                <th scope='col' className='px-3 py-2 text-right font-medium'>
                  {t('feeds.diff.col.old')}
                </th>
                <th scope='col' className='px-3 py-2 text-right font-medium'>
                  {t('feeds.diff.col.new')}
                </th>
                <th scope='col' className='px-3 py-2 text-right font-medium'>
                  {t('feeds.diff.col.delta')}
                </th>
                <th scope='col' className='px-3 py-2 font-medium'>
                  {t('feeds.diff.col.action')}
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, shown).map((r) => (
                <tr key={r.id} className='border-b last:border-b-0'>
                  <td className='px-3 py-2 font-mono text-xs font-medium text-foreground'>{r.key}</td>
                  <td className='px-3 py-2 text-xs text-muted-foreground'>{r.warehouse}</td>
                  <td className='px-3 py-2 text-right font-mono text-xs tabular-nums text-muted-foreground'>
                    {r.oldVal}
                  </td>
                  <td className='px-3 py-2 text-right font-mono text-xs tabular-nums text-foreground'>
                    {r.newVal}
                  </td>
                  <td
                    className={cn(
                      'px-3 py-2 text-right font-mono text-xs tabular-nums',
                      r.delta !== undefined && r.delta > 0 && 'text-emerald-600 dark:text-emerald-400',
                      r.delta !== undefined && r.delta < 0 && 'text-destructive',
                    )}
                  >
                    {r.delta !== undefined ? (r.delta > 0 ? `+${r.delta}` : String(r.delta)) : '—'}
                  </td>
                  <td className='px-3 py-2 text-xs'>
                    <Badge
                      variant={
                        r.kind === 'issue'
                          ? 'destructive'
                          : r.kind === 'unknown' || r.kind === 'missing'
                            ? 'secondary'
                            : 'outline'
                      }
                    >
                      {r.kind === 'unknown'
                        ? t('feeds.diff.unknown_badge')
                        : r.kind === 'missing'
                          ? t('feeds.diff.missing_badge')
                          : r.action}
                    </Badge>
                    {r.detail ? <span className='ml-2 text-muted-foreground'>{r.detail}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > shown ? (
        <Button
          type='button'
          variant='outline'
          size='sm'
          className='self-start'
          onClick={() => setShown((n) => n + pageSize)}
        >
          {t('feeds.diff.more', { n: filtered.length - shown })}
        </Button>
      ) : null}
    </div>
  )
}

function StatTile({ label, value, warn = false }: { label: string; value: number; warn?: boolean }) {
  return (
    <div className='rounded-lg border bg-card px-3 py-2 text-center'>
      <dd className={cn('m-0 text-lg font-semibold tabular-nums', warn && 'text-amber-600 dark:text-amber-400')}>
        {value}
      </dd>
      <dt className='text-xs text-muted-foreground'>{label}</dt>
    </div>
  )
}
