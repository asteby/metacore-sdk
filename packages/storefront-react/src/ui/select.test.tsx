// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Select } from './select'

const options = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
  { value: 'c', label: 'Gamma' },
]
const props = { id: 'f', name: 'sort', label: 'Sort', options }

afterEach(cleanup)

describe('Select: no-JS / pre-hydration markup', () => {
  it('renders a real <select> with every option, its name, id and default value', () => {
    const host = document.createElement('div')
    host.innerHTML = renderToString(<Select {...props} defaultValue="b" />)
    const sel = host.querySelector('select')!
    expect(sel.getAttribute('name')).toBe('sort')
    expect(sel.getAttribute('id')).toBe('f')
    expect(sel.classList.contains('select')).toBe(true)
    expect([...sel.options].map((o) => o.value)).toEqual(['a', 'b', 'c'])
    expect(sel.value).toBe('b')
    expect(host.querySelector('[role="combobox"]')).toBeNull()
    expect(host.querySelector('[data-select-native=""]')).not.toBeNull()
  })

})

describe('Select: enhanced listbox', () => {
  it('hides the native select, opens the listbox and emits change on the native element', () => {
    const onChange = vi.fn()
    const { container } = render(
      <form onChange={(e) => onChange((e.target as HTMLSelectElement).value)}>
        <Select {...props} defaultValue="a" />
      </form>,
    )
    const native = container.querySelector('select')!
    expect(native.getAttribute('aria-hidden')).toBe('true')
    expect(native.hasAttribute('id')).toBe(false)
    expect(container.querySelector('[data-select-native="hidden"]')).not.toBeNull()

    const trigger = screen.getByRole('combobox')
    expect(trigger.id).toBe('f')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getAllByRole('option').map((o) => o.textContent)).toEqual(['Alpha', 'Beta', 'Gamma'])
    fireEvent.click(screen.getByRole('option', { name: 'Gamma' }))
    expect(native.value).toBe('c')
    expect(onChange).toHaveBeenCalledWith('c')
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('keyboard: ArrowDown opens, ArrowDown moves, Enter picks, Escape closes', () => {
    const { container } = render(<Select {...props} />)
    const trigger = screen.getByRole('combobox')
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(screen.getByRole('listbox')).toBeTruthy()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(container.querySelector('select')!.value).toBe('b')
    fireEvent.keyDown(trigger, { key: 'ArrowUp' })
    fireEvent.keyDown(trigger, { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('follows defaultValue changes (back/forward navigation)', () => {
    const { rerender } = render(<Select {...props} defaultValue="a" />)
    expect(screen.getByRole('combobox').textContent).toContain('Alpha')
    rerender(<Select {...props} defaultValue="c" />)
    expect(screen.getByRole('combobox').textContent).toContain('Gamma')
    act(() => {})
  })
})
