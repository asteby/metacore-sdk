// Presentational chrome for declarative form layouts (see `form-layout.ts`).
// Kept apart from the grouping logic so the pure helper stays React-free and the
// two renderers (`dynamic-form.tsx`, `dialogs/dynamic-record.tsx`) share one
// look for sections and the wizard progress bar.
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
    Button,
} from '@asteby/metacore-ui/primitives'
import { ChevronDown } from 'lucide-react'
import { ProcessStepper } from '@asteby/metacore-ui/wizard'
import type { FieldGroup } from './form-layout'
import { useBundledTranslation, type TranslationBundles } from './bundled-translation'

/**
 * Section chrome for `mode: "sections"`. Wraps a group's (already gridded)
 * fields in a titled block.
 *  - The default/orphan group renders with NO chrome, so a layout-less form (one
 *    default group) is visually identical to the legacy flat list.
 *  - A section whose `collapsed` is defined (true/false) is rendered COLLAPSIBLE,
 *    starting collapsed when `collapsed === true`. A section with no `collapsed`
 *    flag renders as a plain, always-open titled block.
 *  - With `foldable` (record dialog and DynamicForm) every titled section folds,
 *    open unless `collapsed === true`.
 *
 * Closed content is NOT mounted. The values live in the form, not in the inputs,
 * so a closed section still validates and submits; but a widget that writes a
 * value when it mounts does nothing until its section is opened. Do not put such
 * a field in a section that starts collapsed.
 */
export function FieldSection({
    group,
    children,
    foldable = false,
    startOpen = false,
    hasError = false,
    errorSignal = 1,
    filledCount = 0,
}: {
    group: FieldGroup<unknown>
    children: React.ReactNode
    /** Every titled section folds, and a closed one says how much it holds. */
    foldable?: boolean
    /** Start open even when `collapsed` (read-only detail with data inside). */
    startOpen?: boolean
    /** A field inside is marked: the section opens itself. */
    hasError?: boolean
    /** Changes on every failed submit, so a section closed over its error reopens. */
    errorSignal?: number
    /** How many fields inside hold data (hint of a closed foldable section). */
    filledCount?: number
}) {
    const collapsible = group.collapsed !== undefined || (foldable && !!group.title)
    const signal = hasError ? errorSignal : 0
    const [open, setOpen] = useState(!group.collapsed || startOpen || hasError)
    // Adjusted while rendering (not in an effect) so the marked field is already
    // mounted when the form looks for it to move the focus.
    const [seenSignal, setSeenSignal] = useState(signal)
    if (signal !== seenSignal) {
        setSeenSignal(signal)
        if (signal) setOpen(true)
    }

    if (group.isDefault) return <>{children}</>

    const header = (
        <div className="min-w-0 text-left">
            {group.title && (
                <h3 className="text-sm font-semibold leading-none">{group.title}</h3>
            )}
            {group.description && (
                <p className="pt-1 whitespace-normal text-sm font-normal text-muted-foreground">{group.description}</p>
            )}
            {foldable && !open && filledCount > 0 && <FilledHint count={filledCount} />}
        </div>
    )

    if (!collapsible) {
        return (
            <section className="grid gap-3">
                {(group.title || group.description) && header}
                {children}
            </section>
        )
    }

    return (
        <Collapsible open={open} onOpenChange={setOpen} className="grid grid-cols-1 gap-3">
            <CollapsibleTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    className={
                        'h-auto w-full justify-between px-0 py-1 hover:bg-transparent' +
                        (foldable ? ' min-h-11 whitespace-normal' : '')
                    }
                >
                    {header}
                    <ChevronDown
                        className={
                            'h-4 w-4 shrink-0 transition-transform ' + (open ? 'rotate-180' : '')
                        }
                    />
                </Button>
            </CollapsibleTrigger>
            <CollapsibleContent className="grid grid-cols-1 gap-3">{children}</CollapsibleContent>
        </Collapsible>
    )
}

function FilledHint({ count }: { count: number }) {
    const { t } = useTranslation()
    return (
        <p className="truncate pt-1 text-xs font-normal text-muted-foreground">
            {withCount(t('dynamic.section_filled', { defaultValue: 'Con datos: {{count}}', count }), count)}
        </p>
    )
}

// Without an i18n instance `t` returns the default text uninterpolated.
const withCount = (text: string, count: number) => text.replace('{{count}}', String(count))

/** The single "Mostrar N campos más" button: brings the fields this organization does not use. */
export function ShowMoreFieldsButton({ count, onClick }: { count: number; onClick: () => void }) {
    const { t } = useTranslation()
    if (count <= 0) return null
    return (
        <Button type="button" variant="ghost" className="min-h-11 justify-self-start text-muted-foreground" onClick={onClick}>
            {withCount(t('dynamic.show_more_fields', { defaultValue: 'Mostrar {{count}} campos más', count }), count)}
        </Button>
    )
}

/**
 * After a failed submit: scrolls to the first marked field (screen order) and
 * focuses its control. `attribute` is the one that carries the field key.
 */
export function focusFirstMarkedField(
    root: HTMLElement | null,
    attribute: string,
    errors: Record<string, string>,
): void {
    if (!root) return
    const row = Array.from(root.querySelectorAll<HTMLElement>(`[${attribute}]`)).find(
        (el) => !!errors[el.getAttribute(attribute) ?? ''],
    )
    if (!row) return
    row.scrollIntoView?.({ block: 'center' })
    const control = Array.from(
        row.querySelectorAll<HTMLElement>('input, textarea, select, button, [tabindex]:not([tabindex="-1"])'),
    ).find((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true' && (el as HTMLInputElement).type !== 'hidden')
    control?.focus({ preventScroll: true })
}

/**
 * Step indicator for `mode: "steps"`: the platform's ProcessStepper (numbered
 * circles with a check when done, label underneath, connectors) plus a
 * "Paso i/n · <title>" caption and the step's description. Same component the
 * process modals (workshop, warehouse) use, so a model wizard, an action wizard
 * and a process modal read the same.
 */
export function WizardProgress({
    groups,
    stepIndex,
    stepLabel = 'Paso',
    onStepClick,
}: {
    groups: FieldGroup<unknown>[]
    stepIndex: number
    stepLabel?: string
    /** Jump back to an already completed step (forward jumps are never offered). */
    onStepClick?: (index: number) => void
}) {
    const current = groups[stepIndex]
    const steps = groups.map((g, i) => ({ key: g.key, label: g.title ?? `${stepLabel} ${i + 1}` }))
    return (
        <div className="pt-1">
            <ProcessStepper steps={steps} activeIndex={stepIndex} onStepClick={onStepClick} />
            <p className="pt-3 text-sm text-muted-foreground">
                {stepLabel} {stepIndex + 1}/{groups.length}
                {current?.title ? ` · ${current.title}` : ''}
            </p>
        </div>
    )
}

/** Texts of the view profile controls. They travel with the SDK: a host without the keys still reads in its language. */
const VIEW_TEXTS: TranslationBundles = {
    es: {
        'viewProfile.moreFields': 'Más campos ({{count}})',
        'viewProfile.lessFields': 'Menos campos',
        'viewProfile.moreData_one': 'Hay 1 dato más',
        'viewProfile.moreData_other': 'Hay {{count}} datos más',
        'dynamic.card_show_more': 'Ver más',
        'dynamic.card_show_less': 'Ver menos',
    },
    en: {
        'viewProfile.moreFields': 'More fields ({{count}})',
        'viewProfile.lessFields': 'Fewer fields',
        'viewProfile.moreData_one': '1 more value',
        'viewProfile.moreData_other': '{{count}} more values',
        'dynamic.card_show_more': 'Show more',
        'dynamic.card_show_less': 'Show less',
    },
}

const FOLD_BUTTON = 'h-auto min-h-11 w-full justify-between whitespace-normal px-3 text-start font-medium'

/** «Más campos (N)»: opens in place the fields that are one tap away. `detail` reads «Ver más». */
export function MoreFieldsToggle({
    count,
    open,
    onToggle,
    filledCount = 0,
    detail = false,
}: {
    count: number
    open: boolean
    onToggle: () => void
    /** Folded fields that something other than the user filled. */
    filledCount?: number
    detail?: boolean
}) {
    const { t } = useBundledTranslation(VIEW_TEXTS)
    if (count <= 0) return null
    const label = detail
        ? t(open ? 'dynamic.card_show_less' : 'dynamic.card_show_more')
        : open
          ? t('viewProfile.lessFields')
          : t('viewProfile.moreFields', { count })
    return (
        <Button type="button" variant="outline" className={FOLD_BUTTON} aria-expanded={open} onClick={onToggle} data-view-more="">
            <span className="min-w-0">
                {label}
                {!open && filledCount > 0 && <FilledHint count={filledCount} />}
            </span>
            <FoldChevron open={open} />
        </Button>
    )
}

/** «Hay N datos más»: brings back, for this record, what the organization turned off but the record holds. */
export function MoreDataLine({ count, onClick }: { count: number; onClick: () => void }) {
    const { t } = useBundledTranslation(VIEW_TEXTS)
    if (count <= 0) return null
    return (
        <Button
            type="button"
            variant="ghost"
            className="h-auto min-h-11 justify-self-start px-3 text-sm font-normal text-muted-foreground"
            onClick={onClick}
            data-view-more-data=""
        >
            {t(count === 1 ? 'viewProfile.moreData_one' : 'viewProfile.moreData_other', { count })}
        </Button>
    )
}

/** A related list that is one tap away: one line, «Variantes (4)». */
export function RelationFold({
    label,
    count,
    forceOpen = false,
    children,
}: {
    label: string
    /** Undefined when it could not be read. */
    count?: number
    /** Something inside is marked with an error. */
    forceOpen?: boolean
    children: React.ReactNode
}) {
    const [chosen, setChosen] = useState(false)
    const open = chosen || forceOpen
    return (
        <section data-view-relation="" className="grid grid-cols-1 gap-3">
            <Button type="button" variant="outline" className={FOLD_BUTTON} aria-expanded={open} onClick={() => setChosen(!open)}>
                <span className="min-w-0">
                    {label}
                    {count !== undefined && ` (${count})`}
                </span>
                <FoldChevron open={open} />
            </Button>
            {open && children}
        </section>
    )
}

const FoldChevron = ({ open }: { open: boolean }) => (
    <ChevronDown className={'h-4 w-4 shrink-0 text-muted-foreground transition-transform ' + (open ? 'rotate-180' : '')} aria-hidden />
)
