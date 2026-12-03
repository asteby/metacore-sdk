// DynamicDateField — modern date picker for declarative forms: a shadcn
// Calendar inside a Popover, instead of the native `<input type="date">` whose
// browser calendar looks dated and gets clipped inside a modal.
//
// Contract: the field VALUE stays an ISO date string ("YYYY-MM-DD") so the form
// payload is unchanged (the kernel/handlers already expect that). We parse the
// string to a Date for the Calendar and format back to ISO on select. The
// Popover portals to the document body, so the calendar is never clipped by the
// modal's overflow — fixing the "se corta" cut-off.
//
// Deliberately NOT reusing metacore-ui's `DatePicker` shared helper: that one
// hard-disables future dates and pins a fixed 240px width, neither of which is
// right for a generic declarative field (a journal entry can be post-dated).
import { useState } from 'react'
import {
    Button,
    Calendar,
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@asteby/metacore-ui/primitives'
import { CalendarIcon, X } from 'lucide-react'
import type { ActionFieldDef } from './types'
import { parseCalendarDate } from './calendar-date'

export interface DynamicDateFieldProps {
    field: ActionFieldDef
    value: any
    onChange: (v: any) => void
    /** Server or client validation failed for this field (PIT-046). */
    invalid?: boolean
    /** Optional lower bound (Date or ISO `YYYY-MM-DD` string); falls back to `field.validation.min` / `minDate`. */
    minDate?: Date | string
    /** Optional upper bound (Date or ISO `YYYY-MM-DD` string); falls back to `field.validation.max` / `maxDate`. */
    maxDate?: Date | string
}

const toDate = parseCalendarDate

function resolveDateBound(raw: unknown): Date | undefined {
    if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? undefined : raw
    if (typeof raw === 'string' && raw.trim()) return parseCalendarDate(raw)
    return undefined
}

function fieldDateBounds(
    field: ActionFieldDef,
    minDateProp?: Date | string,
    maxDateProp?: Date | string,
): { min?: Date; max?: Date } {
    const v =
        field.validation && typeof field.validation === 'object'
            ? (field.validation as Record<string, unknown>)
            : undefined
    const min = resolveDateBound(minDateProp ?? v?.minDate ?? v?.min_date ?? (typeof v?.min === 'string' ? v.min : undefined))
    const max = resolveDateBound(maxDateProp ?? v?.maxDate ?? v?.max_date ?? (typeof v?.max === 'string' ? v.max : undefined))
    return { min, max }
}

function calendarDisabledMatcher(min?: Date, max?: Date): { before: Date; after: Date } | { before: Date } | { after: Date } | undefined {
    if (min && max) return { before: min, after: max }
    if (min) return { before: min }
    if (max) return { after: max }
    return undefined
}

// Format a Date back to "YYYY-MM-DD" (local, no timezone shift).
function toISO(d: Date): string {
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
}

// Human label for the trigger. Locale-aware, falls back to the raw ISO.
function label(d: Date | undefined): string {
    if (!d) return ''
    try {
        return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' })
    } catch {
        return toISO(d)
    }
}

export function DynamicDateField({ field, value, onChange, invalid, minDate, maxDate }: DynamicDateFieldProps) {
    const [open, setOpen] = useState(false)
    const selected = toDate(value)
    const { min, max } = fieldDateBounds(field, minDate, maxDate)
    const disabled = calendarDisabledMatcher(min, max)
    const clearable = !field.required && Boolean(selected)

    return (
        <div className="relative flex items-center w-full">
            <Popover open={open} onOpenChange={setOpen}>
                <PopoverTrigger asChild>
                    <Button
                        type="button"
                        variant="outline"
                        id={field.key}
                        data-empty={!selected}
                        aria-invalid={invalid || undefined}
                        className={
                            'w-full justify-start text-start font-normal data-[empty=true]:text-muted-foreground' +
                            (clearable ? ' pr-8' : '') +
                            (invalid ? ' border-destructive ring-1 ring-destructive/30' : '')
                        }
                    >
                        <CalendarIcon className="mr-2 size-4 shrink-0 opacity-50" />
                        <span className="truncate">
                            {selected ? label(selected) : (field.placeholder || 'Elige una fecha')}
                        </span>
                    </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                        mode="single"
                        captionLayout="dropdown"
                        selected={selected}
                        defaultMonth={selected}
                        disabled={disabled}
                        onSelect={(d: Date | undefined) => {
                            onChange(d ? toISO(d) : '')
                            setOpen(false)
                        }}
                    />
                </PopoverContent>
            </Popover>
            {clearable && (
                <button
                    type="button"
                    aria-label="Limpiar fecha"
                    data-clear-date=""
                    onClick={() => {
                        onChange('')
                        setOpen(false)
                    }}
                    className="absolute right-2 inline-flex size-5 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                    <X className="size-3.5" aria-hidden="true" />
                </button>
            )}
        </div>
    )
}

export default DynamicDateField
