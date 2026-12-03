import type { ActionDefinition, RelatedRecordAction, TableMetadata } from './types'

const IDENTIFIER = /^[A-Za-z][A-Za-z0-9_]*$/
const RECORD_ID = /^[A-Za-z0-9_-]+$/
const NIL_UUID = '00000000-0000-0000-0000-000000000000'

/** Resolve in priority order. An omitted, unreadable, or malformed preferred
 * field fails closed; only an explicitly null/empty value selects the fallback. */
export function relatedRecordTarget(action: Pick<RelatedRecordAction, 'type' | 'targets'>, row: Record<string, unknown>): { model: string; id: string } | null {
    if (action.type !== 'related_record' || !Array.isArray(action.targets) || !row) return null
    for (const target of action.targets) {
        if (!target || !IDENTIFIER.test(target.field) || !IDENTIFIER.test(target.model) || !Object.prototype.hasOwnProperty.call(row, target.field)) return null
        const value = row[target.field]
        if (value === null || value === '' || value === NIL_UUID) continue
        if (typeof value !== 'string' || !RECORD_ID.test(value) || target.canRead !== true) return null
        return { model: target.model, id: value }
    }
    return null
}

/** Merge host-authorized related links without replacing ordinary CRUD actions. */
export function withRelatedRecordActions(metadata: TableMetadata): TableMetadata {
    const related = Array.isArray(metadata.relatedRecordActions) ? metadata.relatedRecordActions : []
    if (!related.length) return metadata
    const explicit = metadata.actions ?? []
    // The normal column renderer synthesizes CRUD when no actions are served.
    // Preserve those controls when appending the first related-record action.
    const actions: ActionDefinition[] = explicit.length || !metadata.enableCRUDActions ? explicit : [
        { key: 'view', name: 'view', label: 'Ver', icon: 'Eye', class: '', type: 'view' },
        { key: 'edit', name: 'edit', label: 'Editar', icon: 'Pencil', class: '', type: 'edit' },
        { key: 'delete', name: 'delete', label: 'Eliminar', icon: 'Trash2', class: '', type: 'delete' },
    ]
    const keys = new Set(actions.map(a => a.key))
    const extra = related.filter(a => a?.type === 'related_record' && typeof a.key === 'string' && !keys.has(a.key) && Array.isArray(a.targets) && a.targets.some(t => t?.canRead === true))
    if (!extra.length) return metadata
    return { ...metadata, actions: [...actions, ...extra.map(a => ({ ...a, name: a.key, icon: a.icon ?? 'ExternalLink', class: '' }))], hasActions: true }
}
