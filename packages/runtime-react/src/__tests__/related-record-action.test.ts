import { describe, expect, it } from 'vitest'
import { relatedRecordTarget, withRelatedRecordActions } from '../related-record-action'
import { gateTableMetadata, makeCan, resolveRowActions } from '../permissions-context'
import { isRowActionVisible } from '../dynamic-columns'
import type { RelatedRecordAction, TableMetadata } from '../types'

const action: RelatedRecordAction = { key: 'related_record_product_id', label: 'Open', type: 'related_record', targets: [
    { field: 'variant_id', model: 'ProductVariant', canRead: true },
    { field: 'product_id', model: 'Product', canRead: true },
] }
const row = { product_id: 'p-1', variant_id: 'v-1' }
const metadata = { title: 'Stock', endpoint: '/data/Stock', columns: [], actions: [], hasActions: false, enableCRUDActions: true, relatedRecordActions: [action] } as unknown as TableMetadata

describe('related record navigation', () => {
    it('selects a variant when present and the product only for an explicitly empty variant', () => {
        expect(relatedRecordTarget(action, row)).toEqual({ model: 'ProductVariant', id: 'v-1' })
        expect(relatedRecordTarget(action, { ...row, variant_id: null })).toEqual({ model: 'Product', id: 'p-1' })
    })
    it('fails closed for a missing, malformed or denied preferred target', () => {
        expect(relatedRecordTarget(action, { product_id: 'p-1' })).toBeNull()
        expect(relatedRecordTarget(action, { ...row, variant_id: '../x' })).toBeNull()
        expect(relatedRecordTarget({ ...action, targets: [{ ...action.targets[0], canRead: false }, action.targets[1]] }, row)).toBeNull()
        expect(relatedRecordTarget({ ...action, targets: [{ ...action.targets[0], canRead: false }, action.targets[1]] }, { ...row, variant_id: null })).toEqual({ model: 'Product', id: 'p-1' })
        expect(relatedRecordTarget(action, { ...row, variant_id: null, product_id: 'p/1' })).toBeNull()
        expect(relatedRecordTarget({ ...action, targets: [{ ...action.targets[0], model: '../x' }] }, row)).toBeNull()
    })
    it('keeps normal CRUD and appends the action without inventing a source action grant', () => {
        expect(withRelatedRecordActions(metadata).actions.map(a => a.key)).toEqual(['view', 'edit', 'delete', action.key])
        const gated = gateTableMetadata(metadata, 'Stock', makeCan(['stock.index'], false))
        expect(gated.actions.map(a => a.key)).toEqual(['view', action.key])
        expect(resolveRowActions(metadata, 'Stock', makeCan(['stock.index'], false), true).map(a => a.key)).toEqual(['view', action.key])
    })
    it('hides an action for a row whose chosen destination is not authorized', () => {
        const limited = { ...action, targets: [{ ...action.targets[0], canRead: false }, action.targets[1]] }
        expect(isRowActionVisible(limited, row)).toBe(false)
        expect(isRowActionVisible(limited, { ...row, variant_id: null })).toBe(true)
        expect(isRowActionVisible(limited, { product_id: 'p-1' })).toBe(false)
    })
})
