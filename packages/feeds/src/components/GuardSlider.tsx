import { useId } from 'react'
import { Badge, cn } from '@asteby/metacore-ui'
import { useFeedsUi, type FeedsUiProps } from '../context'

export interface GuardSliderProps extends FeedsUiProps {
  /** Human-readable guard label (e.g. "Máximo de SKUs que pueden cambiar"). */
  label: string
  /** Helper explanation displayed beneath the slider. */
  hint?: string
  /** Current threshold value. */
  value: number
  /** Callback when the user changes the threshold. */
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  /** Unit suffix (defaults to `'%'`). */
  unit?: string
  /** Optional observed value from a dry-run to render a pass/breach badge. */
  observed?: number
  disabled?: boolean
  id?: string
  className?: string
}

/**
 * Accessible percentage/threshold slider for feed safety guards, with optional
 * live comparison against an observed dry-run metric.
 */
export function GuardSlider({
  label,
  hint,
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  unit = '%',
  observed,
  disabled = false,
  id,
  className,
  ...ui
}: GuardSliderProps) {
  const { t } = useFeedsUi(ui)
  const autoId = useId()
  const inputId = id ?? autoId
  const hintId = hint ? `${inputId}-hint` : undefined
  const breached = observed !== undefined && observed > value

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <div className='flex flex-wrap items-center justify-between gap-2 text-sm'>
        <label htmlFor={inputId} className='font-medium text-foreground'>
          {label}
        </label>
        <div className='flex items-center gap-2'>
          {observed !== undefined ? (
            <Badge variant={breached ? 'destructive' : 'secondary'} className='tabular-nums'>
              {t('feeds.guard.actual', { value: Number(observed.toFixed(1)), unit })} ·{' '}
              {t(breached ? 'feeds.guard.breached' : 'feeds.guard.passed')}
            </Badge>
          ) : null}
          <span className='font-mono text-sm tabular-nums text-foreground' data-testid='guard-slider-value'>
            {value}
            {unit}
          </span>
        </div>
      </div>

      <input
        id={inputId}
        type='range'
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-describedby={hintId}
        aria-valuetext={`${value}${unit}`}
        onChange={(e) => onChange(Number(e.target.value))}
        className='h-2 w-full cursor-pointer appearance-none rounded-lg bg-muted accent-[var(--primary)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'
      />

      {hint ? (
        <p id={hintId} className='m-0 text-xs text-muted-foreground'>
          {hint}
        </p>
      ) : null}
    </div>
  )
}
