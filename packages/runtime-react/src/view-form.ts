// How a view profile (view-levels.ts) shapes a form or a detail: the main
// fields first and short, the secondary ones behind one button, the `off` ones
// out, and one quiet line when an `off` field holds data. Shared by the record
// dialog and DynamicForm. Pure: no React, no UI imports.
import {
    fieldViewLevel,
    holdsViewData,
    readFieldValue,
    type FieldViewScope,
    type VisibilityField,
} from './form-field-visibility'
import { getFieldSection, groupFieldsBySection, DEFAULT_SECTION_KEY, type FieldGroup, type FormLayout } from './form-layout'

/** Up to this many main fields are one plain list, without section titles. */
export const FLAT_FORM_MAX = 12

export interface ViewFields<F> {
    main: F[]
    secondary: F[]
    /** `off` fields already brought back on this record. */
    shownOff: F[]
    /** `off` fields that hold data and are not on screen. */
    heldOff: F[]
}

/**
 * Splits fields that already passed the other rules (hidden, `visible_when`,
 * section). `record`: where an `off` field would hold data; `live` only counts
 * for what code wrote (`revealed`), since nobody can type in a field that is off.
 */
export function splitByViewLevel<F extends VisibilityField>(
    fields: F[],
    view: FieldViewScope,
    data: {
        record?: Record<string, any> | null
        live?: Record<string, any> | null
        revealed?: ReadonlySet<string>
    } = {},
): ViewFields<F> {
    const out: ViewFields<F> = { main: [], secondary: [], shownOff: [], heldOff: [] }
    for (const f of fields) {
        const level = fieldViewLevel(f, view)
        if (level !== 'off') out[level].push(f)
        else if (view.shown?.has(f.key)) out.shownOff.push(f)
        else if (holdsViewData(f, readFieldValue(data.revealed?.has(f.key) ? data.live : data.record, f.key))) out.heldOff.push(f)
    }
    return out
}

/** The main fields fit one plain list. A layout with steps or an assisted section keeps its shape. */
export function fitsFlatForm(main: readonly unknown[], layout: FormLayout | undefined): boolean {
    return layout?.mode !== 'steps' && main.length <= FLAT_FORM_MAX && !layout?.sections?.some((s) => s.assist)
}

/** The main fields as groups: one plain list, or today's sections, all open. */
export function groupMainFields<F extends { section?: string }>(
    main: F[],
    layout: FormLayout | undefined,
    values: Record<string, any> | null | undefined,
    flat: boolean,
): FieldGroup<F>[] {
    if (flat) return [{ key: DEFAULT_SECTION_KEY, isDefault: true, fields: main }]
    return groupFieldsBySection(main, layout, values).map((g) => (g.collapsed ? { ...g, collapsed: false } : g))
}

/** A wizard step plus the secondary fields offered in it. */
export interface ViewStep<F> extends FieldGroup<F> {
    extra: F[]
}

/**
 * Wizard: the level applies inside each step. A step with nothing main is
 * skipped and its secondary fields are offered in the last one. An assisted step
 * keeps its secondary fields: the interview is the step.
 */
export function groupViewSteps<F extends { section?: string; key: string }>(
    fields: ViewFields<F>,
    ordered: F[],
    layout: FormLayout | undefined,
    values: Record<string, any> | null | undefined,
): ViewStep<F>[] {
    const assisted = new Set((layout?.sections ?? []).filter((s) => s.assist).map((s) => s.key))
    const stays = new Set<F>([
        ...fields.main,
        ...fields.shownOff,
        ...fields.secondary.filter((f) => assisted.has(getFieldSection(f) ?? '')),
    ])
    const pick = stays.size > 0 ? ordered.filter((f) => stays.has(f)) : fields.secondary
    const steps: ViewStep<F>[] = groupFieldsBySection(pick, layout, values).map((g) => ({ ...g, extra: [] }))
    const known = new Set(layout?.sections?.map((s) => s.key))
    for (const f of fields.secondary) {
        if (pick.includes(f) || steps.length === 0) continue
        const section = getFieldSection(f)
        const own = steps.find((s) => s.key === (section && known.has(section) ? section : DEFAULT_SECTION_KEY))
        ;(own ?? steps[steps.length - 1]).extra.push(f)
    }
    return steps
}
