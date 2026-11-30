// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { RelationSummaryCell, parseRelationSummary } from '../relation-summary-cell'

afterEach(cleanup)

describe('parseRelationSummary', () => {
    it('accepts the served contract', () => {
        expect(parseRelationSummary({ items: ['2 x Whey'], total: 5, more: 4, text: '2 x Whey' })).toEqual({
            items: ['2 x Whey'],
            total: 5,
            more: 4,
            text: '2 x Whey',
        })
    })
    it('derives more/text when absent and drops blanks', () => {
        const v = parseRelationSummary({ items: ['a', ' ', 'b'], total: 5 })
        expect(v).toMatchObject({ items: ['a', 'b'], more: 3, text: 'a, b' })
    })
    it.each([null, undefined, 'x', 3, [], {}, { items: 'nope' }])('rejects %j', (v) => {
        expect(parseRelationSummary(v)).toBeNull()
    })
})

describe('RelationSummaryCell', () => {
    it('renders one chip per item and the +N more', () => {
        render(<RelationSummaryCell label="Productos" value={{ items: ['2 x Whey', '1 x Creatina'], total: 5, more: 3, text: '2 x Whey, 1 x Creatina' }} />)
        const list = screen.getByRole('list', { name: 'Productos' })
        expect(list.querySelectorAll('li')).toHaveLength(3)
        expect(screen.getByText('2 x Whey')).toBeTruthy()
        expect(screen.getByText('y 3 más')).toBeTruthy()
    })
    it('uses the i18n label with the count', () => {
        const t = (k: string, o?: Record<string, unknown>) => (k === 'datatable.relation_summary_more' ? `${o?.count} more` : k)
        render(<RelationSummaryCell t={t} value={{ items: ['a'], total: 3, more: 2, text: 'a' }} />)
        expect(screen.getByText('2 more')).toBeTruthy()
    })
    it('shows no more-label when everything fits', () => {
        const { container } = render(<RelationSummaryCell value={{ items: ['a'], total: 1, more: 0, text: 'a' }} />)
        expect(container.querySelector('[data-relation-summary-more]')).toBeNull()
    })
    it('says «y N más» when nothing is shown but children exist, never a meaningless dash', () => {
        const { container } = render(<RelationSummaryCell value={{ items: [], total: 4, more: 4, text: '' }} />)
        expect(container.textContent).toBe('y 4 más')
    })
    it('renders a dash for no summary / empty / malformed values', () => {
        for (const v of [undefined, null, { items: [], total: 0, more: 0, text: '' }, 'oops']) {
            const { container, unmount } = render(<RelationSummaryCell value={v} />)
            expect(container.textContent).toBe('-')
            unmount()
        }
    })
})
