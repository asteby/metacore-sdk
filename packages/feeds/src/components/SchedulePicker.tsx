import { useId } from 'react'
import { Button, cn } from '@asteby/metacore-ui'
import { useFeedsUi, type FeedsUiProps } from '../context'
import type { FeedSchedule, OnMissingPolicy } from '../types'

export interface SchedulePreset {
  cron: string
  label: string
}

export interface SchedulePickerProps extends FeedsUiProps {
  value: FeedSchedule
  onChange: (next: FeedSchedule) => void
  /** Override preset buttons. Defaults to daily 07:00, weekdays 06:00, Mon-Sat 22:00, hourly. */
  presets?: SchedulePreset[]
  /** Available IANA timezones. */
  timezones?: string[]
  disabled?: boolean
  className?: string
}

export const DEFAULT_TIMEZONES = [
  'America/Caracas',
  'America/Mexico_City',
  'America/Bogota',
  'America/Lima',
  'America/New_York',
  'UTC',
] as const

const CRON_FIELD_RE = /^[\d*/,\-]+$/

/** Validates standard 5-field cron syntax (`min hour dom month dow`). */
export function isValidCronExpression(cron: string): boolean {
  const parts = cron.trim().split(/\s+/)
  if (parts.length !== 5) return false
  return parts.every((p) => CRON_FIELD_RE.test(p))
}

const inputCls =
  'h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'

/**
 * Cron schedule selector with quick presets, custom 5-field cron input with
 * validation, IANA timezone picker, and `on_missing` policy buttons.
 */
export function SchedulePicker({
  value,
  onChange,
  presets,
  timezones,
  disabled = false,
  className,
  ...ui
}: SchedulePickerProps) {
  const { t } = useFeedsUi(ui)
  const cronId = useId()
  const tzId = useId()

  const resolvedPresets: SchedulePreset[] = presets ?? [
    { cron: '0 7 * * *', label: t('feeds.schedule.preset.daily_7') },
    { cron: '0 6 * * 1-5', label: t('feeds.schedule.preset.weekdays_6') },
    { cron: '0 22 * * 1-6', label: t('feeds.schedule.preset.mon_sat_22') },
    { cron: '0 * * * *', label: t('feeds.schedule.preset.hourly') },
  ]

  const tzOptions = timezones ?? [...DEFAULT_TIMEZONES]
  const currentTz = value.tz || tzOptions[0] || 'UTC'
  const effectiveTzOptions = tzOptions.includes(currentTz) ? tzOptions : [currentTz, ...tzOptions]
  const cronValid = isValidCronExpression(value.cron)
  const onMissing: OnMissingPolicy = value.on_missing ?? 'notify'

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div className='flex flex-col gap-1.5'>
        <span className='text-xs text-muted-foreground'>{t('feeds.schedule.presets')}</span>
        <div className='grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4'>
          {resolvedPresets.map((p) => {
            const selected = value.cron.trim() === p.cron
            return (
              <button
                key={p.cron}
                type='button'
                disabled={disabled}
                aria-pressed={selected}
                onClick={() => onChange({ ...value, cron: p.cron })}
                className={cn(
                  'rounded-lg border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50',
                  selected ? 'border-primary bg-primary/5' : 'border-border bg-card hover:bg-muted/40',
                )}
              >
                <div className='text-sm font-medium text-foreground'>{p.label}</div>
                <div className='mt-0.5 font-mono text-xs text-muted-foreground'>{p.cron}</div>
              </button>
            )
          })}
        </div>
      </div>

      <div className='grid grid-cols-1 gap-3 sm:grid-cols-2'>
        <div className='flex flex-col gap-1'>
          <label htmlFor={cronId} className='text-xs text-muted-foreground'>
            {t('feeds.schedule.cron_label')}
          </label>
          <input
            id={cronId}
            type='text'
            value={value.cron}
            disabled={disabled}
            aria-invalid={!cronValid}
            placeholder={t('feeds.schedule.cron_placeholder')}
            onChange={(e) => onChange({ ...value, cron: e.target.value })}
            className={cn(inputCls, 'font-mono', !cronValid && 'border-destructive')}
          />
          {!cronValid ? (
            <p role='alert' className='m-0 text-xs text-destructive'>
              {t('feeds.schedule.cron_invalid')}
            </p>
          ) : null}
        </div>

        <div className='flex flex-col gap-1'>
          <label htmlFor={tzId} className='text-xs text-muted-foreground'>
            {t('feeds.schedule.tz_label')}
          </label>
          <select
            id={tzId}
            value={currentTz}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, tz: e.target.value })}
            className={inputCls}
          >
            {effectiveTzOptions.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className='flex flex-col gap-1.5'>
        <span className='text-xs text-muted-foreground'>{t('feeds.schedule.on_missing_label')}</span>
        <div className='inline-flex flex-wrap gap-1.5' role='group' aria-label={t('feeds.schedule.on_missing_label')}>
          {(['notify', 'ignore', 'fail'] as const).map((policy) => (
            <Button
              key={policy}
              type='button'
              size='sm'
              variant={onMissing === policy ? 'default' : 'outline'}
              aria-pressed={onMissing === policy}
              disabled={disabled}
              onClick={() => onChange({ ...value, on_missing: policy })}
            >
              {t(`feeds.schedule.on_missing.${policy}`)}
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}
