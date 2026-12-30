// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { FieldSection } from '../form-layout-ui'

afterEach(cleanup)
const group = (extra = {}) => ({ key: 's', title: 'Envío', isDefault: false, fields: [], ...extra }) as any

describe('FieldSection', () => {
    it('without foldable (setup steps) a plain section has no trigger', () => {
        const { container } = render(<FieldSection group={group()}><i>x</i></FieldSection>)
        expect(container.innerHTML).toBe(
            '<section class="grid gap-3"><div class="min-w-0 text-left"><h3 class="text-sm font-semibold leading-none">Envío</h3></div><i>x</i></section>',
        )
    })
    it('without foldable a collapsed section keeps its compact trigger and no hint', () => {
        render(<FieldSection group={group({ collapsed: true })} filledCount={3}><i>x</i></FieldSection>)
        const trigger = screen.getByRole('button')
        expect(trigger.className.split(' ')).not.toContain('min-h-11')
        expect(trigger.textContent).toBe('Envío')
    })
    it('foldable: open by default, 44px trigger, hint only when closed, content unmounted', () => {
        render(<FieldSection group={group()} foldable filledCount={2}><i>dentro</i></FieldSection>)
        const trigger = screen.getByRole('button')
        expect(trigger.getAttribute('aria-expanded')).toBe('true')
        expect(trigger.className.split(' ')).toContain('min-h-11')
        expect(screen.queryByText(/Con datos/)).toBeNull()
        fireEvent.click(trigger)
        expect(trigger.getAttribute('aria-expanded')).toBe('false')
        expect(screen.getByText('Con datos: 2')).toBeTruthy()
        expect(screen.queryByText('dentro')).toBeNull()
    })
    it('opens itself on an error, and again on the next failed submit', () => {
        const ui = (hasError: boolean, signal: number) => (
            <FieldSection group={group({ collapsed: true })} foldable hasError={hasError} errorSignal={signal}><i>dentro</i></FieldSection>
        )
        const { rerender } = render(ui(false, 0))
        expect(screen.queryByText('dentro')).toBeNull()
        rerender(ui(true, 1))
        expect(screen.getByText('dentro')).toBeTruthy()
        fireEvent.click(screen.getByRole('button'))
        expect(screen.queryByText('dentro')).toBeNull()
        rerender(ui(true, 1))
        expect(screen.queryByText('dentro')).toBeNull()
        rerender(ui(true, 2))
        expect(screen.getByText('dentro')).toBeTruthy()
    })
    it('a collapsed section starts open when told so (detail with data)', () => {
        render(<FieldSection group={group({ collapsed: true })} foldable startOpen><i>dentro</i></FieldSection>)
        expect(screen.getByText('dentro')).toBeTruthy()
    })
})
