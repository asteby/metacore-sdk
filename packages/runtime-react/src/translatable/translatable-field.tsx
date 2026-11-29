import type { ReactNode } from 'react'
import { SegmentedControl } from '@asteby/metacore-ui/primitives'

export interface TranslatableFieldProps {
    /** Label content; rendered by the caller's `Label` so required marks stay theirs. */
    label: ReactNode
    /** Languages to choose from. Fewer than two renders the label alone. */
    locales?: string[]
    locale?: string
    onLocaleChange?: (locale: string) => void
    /** Accessible name of the language switch. */
    localeLabel: string
    /** Visible text of a language code; defaults to the upper-cased code. */
    formatLocale?: (code: string) => string
    /** The field control (any text input) for the selected language. */
    children: ReactNode
    className?: string
    'data-aby-field'?: string
}

/**
 * Wraps any text field whose metadata marks it translatable: the label on the
 * left, a language switch on its right and the control below. The switch is a
 * single tab stop (arrows, Home/End move inside it); the control and its
 * per-language value are owned by the caller (see `useTranslationDrafts`).
 */
export function TranslatableField({
    label, locales, locale, onLocaleChange, localeLabel, formatLocale, children, className, ...rest
}: TranslatableFieldProps) {
    const switchable = !!locales && locales.length > 1 && !!locale && !!onLocaleChange
    return (
        <div className={className ?? 'flex flex-col gap-1.5'} {...rest}>
            <div className="flex items-center justify-between gap-2">
                {label}
                {switchable && (
                    <SegmentedControl
                        size="sm"
                        aria-label={localeLabel}
                        value={locale}
                        onValueChange={onLocaleChange}
                        items={locales.map(code => ({ value: code, label: formatLocale ? formatLocale(code) : code.toUpperCase() }))}
                    />
                )}
            </div>
            {children}
        </div>
    )
}
