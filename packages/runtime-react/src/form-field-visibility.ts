// One predicate for "does this form field exist right now?". The render, the
// required gate, the orphan-error detection, the translation patches and the
// payload all use it, so a field the user cannot see never blocks the save and
// never travels empty.
//
// A field is visible when ALL of these hold:
//   1. it is not hidden, and not readonly on create;
//   2. its own `visible_when` passes;
//   3. its section's `visible_when` passes (when a layout is given);
//   4. it is not `org_unmet`, or it held data when the form loaded (baseline),
//      or code wrote a value into it (revealed), or the user asked for the rest.
//
// Pure: no React, no UI imports.
import { evaluateVisibleWhen, getVisibleWhen } from './dynamic-form-schema'
import { getFieldSection, type FormLayout } from './form-layout'
import { isBooleanField } from './nullable-boolean'
import { normalizeNilUuid } from './nil-uuid'
import type { VisibleWhen } from './types'

/** The part of a field definition the predicate reads. */
export interface VisibilityField {
    key: string
    type?: string
    hidden?: boolean
    readonly?: boolean
    section?: string
    defaultValue?: any
    visible_when?: VisibleWhen
    visibleWhen?: VisibleWhen
    org_unmet?: boolean
    orgUnmet?: boolean
    create_default?: string | boolean
    createDefault?: string | boolean
}

/** What rules 3 and 4 need. Omitted by a caller = those rules do not apply. */
export interface FieldVisibilityScope {
    layout?: FormLayout
    /**
     * The record as loaded (edit / view) or the `defaults` prop (create). Never
     * the live values: clearing a value must not make its field vanish.
     */
    baseline?: Record<string, any> | null
    /** Keys written by code (prefill, proposals, assist, widgets), not typed. */
    revealed?: ReadonlySet<string>
    /** The user pressed "Mostrar N campos más". */
    showOrgUnmet?: boolean
}

/** The host marked the field / column as irrelevant for this organization. */
export function isOrgUnmet(field: { org_unmet?: boolean; orgUnmet?: boolean } | null | undefined): boolean {
    return (field?.org_unmet ?? field?.orgUnmet) === true
}

/** The manifest default the host serves only to seed a NEW record. */
export function getCreateDefault(field: Pick<VisibilityField, 'create_default' | 'createDefault'>): string | boolean | undefined {
    return field.create_default ?? field.createDefault
}

function declaredDefault(field: VisibilityField): unknown {
    const value = getCreateDefault(field) ?? field.defaultValue
    return value === '' || value === null ? undefined : value
}

/** The field holds exactly its declared default. False when it declares none. */
export function equalsDeclaredDefault(field: VisibilityField, value: unknown): boolean {
    const fallback = declaredDefault(field)
    return fallback !== undefined && String(value) === String(fallback)
}

// isEmptyViewValue — a value that renders as "—" in the read-only detail:
// null/undefined, blank strings, empty arrays/objects, the nil UUID and the Go
// zero time. `false` and `0` are real values and are NOT empty.
export function isEmptyViewValue(raw: unknown): boolean {
    const value = normalizeNilUuid(raw as any)
    if (value === null || value === undefined) return true
    if (typeof value === 'string') {
        const v = value.trim()
        return v === '' || v.startsWith('0001-01-01')
    }
    if (Array.isArray(value)) return value.length === 0
    if (typeof value === 'object') return Object.keys(value as object).length === 0
    return false
}

/**
 * The value says something the declared default does not. A boolean with no
 * declared default never counts: `false` there is indistinguishable from "nobody
 * touched it".
 */
export function fieldHoldsData(field: VisibilityField, value: unknown): boolean {
    if (isEmptyViewValue(value)) return false
    if (isBooleanField(field) && declaredDefault(field) === undefined) return false
    return !equalsDeclaredDefault(field, value)
}

/** Reads `key` off a record, flat (`"Ext.col"` as a key) or nested. */
export function readFieldValue(record: Record<string, any> | null | undefined, key: string): unknown {
    if (!record) return undefined
    if (Object.prototype.hasOwnProperty.call(record, key)) return record[key]
    return key.split('.').reduce<any>((acc, part) => acc?.[part], record)
}

/** Rule 3. A field whose section is unknown is never gated by a section. */
export function passesSectionGate(
    field: VisibilityField,
    values: Record<string, any> | null | undefined,
    layout: FormLayout | undefined,
): boolean {
    const key = getFieldSection(field)
    const section = key ? layout?.sections?.find((s) => s.key === key) : undefined
    return evaluateVisibleWhen(getVisibleWhen(section), values)
}

/** Rule 4. */
export function passesOrgGate(field: VisibilityField, scope: FieldVisibilityScope): boolean {
    if (!isOrgUnmet(field) || scope.showOrgUnmet || scope.revealed?.has(field.key)) return true
    return fieldHoldsData(field, readFieldValue(scope.baseline, field.key))
}

/**
 * Rules 2, 3 and 4. Without `values` the `visible_when` rules do not apply;
 * without `scope` rules 3 and 4 do not (the behaviour older callers get).
 */
export function passesFieldGates(
    field: VisibilityField,
    values: Record<string, any> | null | undefined,
    scope?: FieldVisibilityScope,
): boolean {
    if (values && !evaluateVisibleWhen(getVisibleWhen(field), values)) return false
    if (!scope) return true
    if (values && !passesSectionGate(field, values, scope.layout)) return false
    return passesOrgGate(field, scope)
}

/** Rules 1 to 4. */
export function isFormFieldVisible(
    field: VisibilityField,
    mode: 'view' | 'edit' | 'create',
    values?: Record<string, any> | null,
    scope?: FieldVisibilityScope,
): boolean {
    if (field.hidden || field.type === 'hidden') return false
    if (mode === 'create' && field.readonly) return false
    return passesFieldGates(field, values, scope)
}

/** Adds keys to a set, returning the SAME set when there is nothing new. */
export function withKeys(prev: ReadonlySet<string>, keys: Iterable<string>): ReadonlySet<string> {
    const added = [...keys].filter((k) => !prev.has(k))
    return added.length > 0 ? new Set([...prev, ...added]) : prev
}
