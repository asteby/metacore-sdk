import { useId, useMemo } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Badge, Button, cn } from '@asteby/metacore-ui'
import { useFeedsUi, type FeedsUiProps } from '../context'

export type DecimalStyle = 'auto' | 'dot' | 'comma'
export type ErrorCellPolicy = 'as_zero' | 'skip'

export interface TargetFieldOption {
  /** Destination key (e.g. `sku`, `name`, `stock.cdmx`, `ignore`). */
  value: string
  /** Display label shown in the column dropdown. */
  label: string
  /** When true, preview cells are parsed as numbers using `decimal` and `errorCells`. */
  numeric?: boolean
}

export interface ColumnMapperProps extends FeedsUiProps {
  /** Detected source column headers (in order). */
  headers: string[]
  /** Sample data rows matching `headers` by column index. */
  rows: string[][]
  /** Total row count in the full file (optional, used in the footer summary). */
  totalRows?: number
  /** Current mapping: source column index (or header name) -> target field value (`'ignore'` for ignored). */
  mapping: Record<number, string>
  /** Target field choices for each column dropdown. */
  fields: TargetFieldOption[]
  /** Required key target value (e.g. `'sku'`). Shows a warning if no column is mapped to it. */
  requiredKey?: string
  /** Number decimal format selector (optional). */
  decimal?: DecimalStyle
  onDecimalChange?: (decimal: DecimalStyle) => void
  /** Policy for `#N/D` or empty numeric cells (optional). */
  errorCells?: ErrorCellPolicy
  onErrorCellsChange?: (policy: ErrorCellPolicy) => void
  /** Called whenever a column's mapping changes. */
  onChange: (next: Record<number, string>) => void
  /** Max preview rows to render (defaults to 10). */
  maxPreviewRows?: number
  disabled?: boolean
  className?: string
}

export interface ParsedPreviewCell {
  kind: 'ok' | 'nd' | 'bad'
  value?: number
}

/** Lightweight client-side preview parser matching `feed_studio.html` & kernel `number_mixed`. */
export function parsePreviewNumber(raw: string, decimal: DecimalStyle = 'auto'): ParsedPreviewCell {
  const trimmed = String(raw ?? '').trim()
  if (!trimmed || /^#n\/d$/i.test(trimmed) || /^#n\/a$/i.test(trimmed)) {
    return { kind: 'nd' }
  }
  let normalized = trimmed
  if (decimal === 'comma' || (decimal === 'auto' && /,\d{1,2}$/.test(trimmed))) {
    normalized = trimmed.replace(/\./g, '').replace(',', '.')
  } else {
    normalized = trimmed.replace(/,/g, '')
  }
  const n = Number(normalized)
  return Number.isFinite(n) ? { kind: 'ok', value: n } : { kind: 'bad' }
}

const selectCls =
  'mt-1 h-8 w-full min-w-[130px] rounded-md border border-input bg-background px-2 text-xs text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * Interactive column-to-field mapper with live cell preview for detected CSV/XLSX headers.
 */
export function ColumnMapper({
  headers,
  rows,
  totalRows,
  mapping,
  fields,
  requiredKey = 'sku',
  decimal = 'auto',
  onDecimalChange,
  errorCells = 'as_zero',
  onErrorCellsChange,
  onChange,
  maxPreviewRows = 10,
  disabled = false,
  className,
  ...ui
}: ColumnMapperProps) {
  const { t } = useFeedsUi(ui)
  const baseId = useId()

  const numericTargets = useMemo(
    () => new Set(fields.filter((f) => f.numeric).map((f) => f.value)),
    [fields],
  )

  const hasRequiredKey = useMemo(
    () => !requiredKey || Object.values(mapping).includes(requiredKey),
    [mapping, requiredKey],
  )

  const visibleRows = useMemo(() => rows.slice(0, maxPreviewRows), [rows, maxPreviewRows])

  if (headers.length === 0) {
    return (
      <div
        className={cn(
          'rounded-lg border border-dashed bg-muted/30 p-6 text-center text-sm text-muted-foreground',
          className,
        )}
      >
        {t('feeds.mapper.empty')}
      </div>
    )
  }

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className='overflow-x-auto rounded-lg border bg-card'>
        <table className='w-full border-collapse text-sm'>
          <thead>
            <tr className='border-b bg-muted/40 text-left text-xs text-muted-foreground'>
              {headers.map((header, idx) => {
                const selectId = `${baseId}-col-${idx}`
                const current = mapping[idx] ?? 'ignore'
                return (
                  <th key={`${header}-${idx}`} scope='col' className='p-2.5 align-bottom font-normal'>
                    <label htmlFor={selectId} className='block font-mono text-xs font-medium text-foreground'>
                      {header}
                    </label>
                    <select
                      id={selectId}
                      aria-label={`${t('feeds.mapper.target_field')}: ${header}`}
                      className={selectCls}
                      value={current}
                      disabled={disabled}
                      onChange={(e) => onChange({ ...mapping, [idx]: e.target.value })}
                    >
                      {fields.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                      {!fields.some((f) => f.value === 'ignore') ? (
                        <option value='ignore'>{t('feeds.mapper.ignore')}</option>
                      ) : null}
                    </select>
                  </th>
                )
              })}
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row, rIdx) => (
              <tr key={rIdx} className='border-b last:border-b-0'>
                {headers.map((_, cIdx) => {
                  const raw = row[cIdx] ?? ''
                  const target = mapping[cIdx] ?? 'ignore'
                  const isIgnored = target === 'ignore'
                  const isNumeric = numericTargets.has(target)
                  let cellTone = ''
                  let annotation = ''

                  if (isIgnored) {
                    cellTone = 'text-muted-foreground/60 line-through'
                  } else if (isNumeric) {
                    const parsed = parsePreviewNumber(raw, decimal)
                    if (parsed.kind === 'nd') {
                      cellTone = 'text-amber-600 dark:text-amber-400'
                      annotation = errorCells === 'as_zero' ? ' → 0' : ' → —'
                    } else if (parsed.kind === 'bad') {
                      cellTone = 'text-destructive font-medium'
                      annotation = ' ✗'
                    }
                  }

                  return (
                    <td
                      key={cIdx}
                      className={cn(
                        'max-w-[240px] truncate px-2.5 py-1.5 text-xs',
                        isNumeric ? 'tabular-nums' : 'font-mono',
                        cellTone,
                      )}
                      title={raw}
                    >
                      {raw}
                      {annotation ? <span className='font-sans'>{annotation}</span> : null}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {totalRows != null && totalRows > visibleRows.length ? (
        <p className='m-0 text-xs text-muted-foreground'>
          {t('feeds.mapper.preview_rows', { shown: visibleRows.length, total: totalRows })}
        </p>
      ) : null}

      {onDecimalChange || onErrorCellsChange ? (
        <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
          {onDecimalChange ? (
            <div className='flex flex-col gap-1.5'>
              <span className='text-xs text-muted-foreground'>{t('feeds.mapper.decimal_label')}</span>
              <div className='inline-flex flex-wrap gap-1' role='group' aria-label={t('feeds.mapper.decimal_label')}>
                {(['auto', 'dot', 'comma'] as const).map((opt) => (
                  <Button
                    key={opt}
                    type='button'
                    size='sm'
                    variant={decimal === opt ? 'default' : 'outline'}
                    aria-pressed={decimal === opt}
                    disabled={disabled}
                    onClick={() => onDecimalChange(opt)}
                  >
                    {t(`feeds.mapper.decimal.${opt}`)}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}

          {onErrorCellsChange ? (
            <div className='flex flex-col gap-1.5'>
              <span className='text-xs text-muted-foreground'>{t('feeds.mapper.error_cells_label')}</span>
              <div className='inline-flex flex-wrap gap-1' role='group' aria-label={t('feeds.mapper.error_cells_label')}>
                {(['as_zero', 'skip'] as const).map((opt) => (
                  <Button
                    key={opt}
                    type='button'
                    size='sm'
                    variant={errorCells === opt ? 'default' : 'outline'}
                    aria-pressed={errorCells === opt}
                    disabled={disabled}
                    onClick={() => onErrorCellsChange(opt)}
                  >
                    {t(`feeds.mapper.error_cells.${opt}`)}
                  </Button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {!hasRequiredKey ? (
        <div role='alert' className='flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive'>
          <AlertTriangle className='size-4 shrink-0' aria-hidden='true' />
          <span>{t('feeds.mapper.missing_key', { key: requiredKey })}</span>
          <Badge variant='destructive' className='ml-auto'>
            {requiredKey}
          </Badge>
        </div>
      ) : null}
    </div>
  )
}
