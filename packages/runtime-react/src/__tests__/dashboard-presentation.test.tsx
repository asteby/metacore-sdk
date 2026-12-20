// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import PresentationWidget from '../widgets/presentation-widget'

afterEach(cleanup)

it('uses the declared funnel sequence without inventing values', () => {
    render(<PresentationWidget locale="en" emptyText="No data" spec={{ key: 'f', title: 'Funnel', kind: 'list', presentation: {
        variant: 'funnel', stage_order: ['seen', 'checkout'],
    } }} data={{ series: [{ key: 'checkout', label: 'Checkout', value: 12 }, { key: 'seen', label: 'Seen', value: 92 }] }} />)
    expect(screen.getAllByRole('listitem').map((node) => node.textContent)).toEqual(['Seen92', 'Checkout12'])
})

it('joins country geometry to real values and retains the list', () => {
    render(<PresentationWidget locale="en" emptyText="No data" spec={{ key: 'g', title: 'Location', kind: 'list', presentation: {
        variant: 'world-map',
    } }} data={{ series: [{ key: 'MX', label: 'MX', value: 54 }] }} />)
    expect(screen.getByRole('img', { name: 'Location' }).querySelector('path title')?.textContent).toBe('Mexico: 54')
    expect(screen.getByRole('button', { name: /Mexico/ }).textContent).toContain('54')
})
