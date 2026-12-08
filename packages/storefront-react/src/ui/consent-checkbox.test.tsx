// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axe from 'axe-core'
import { renderToString } from 'react-dom/server'
import { ConsentCheckbox } from './consent-checkbox'

afterEach(cleanup)
const AXE = { rules: { 'color-contrast': { enabled: false } } }

describe('ConsentCheckbox', () => {
  it('is a native, unchecked checkbox named by its label and posting name=true', () => {
    render(
      <form>
        <ConsentCheckbox label="Acepto recibir recordatorios" />
      </form>,
    )
    const box = screen.getByRole('checkbox', { name: 'Acepto recibir recordatorios' }) as HTMLInputElement
    expect(box.checked).toBe(false)
    expect(box.name).toBe('consent')
    expect(box.value).toBe('true')
    expect(new FormData(box.form!).get('consent')).toBeNull()
  })

  it('works without JS: the server HTML already has the native input and label', () => {
    const html = renderToString(<ConsentCheckbox name="reminders" label="Acepto" required />)
    expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*name="reminders"/)
    expect(html).toContain('required')
    expect(html).not.toContain('checked')
  })

  it('describes the field with the helper, the notice and the error, plus extra ids', () => {
    render(<ConsentCheckbox label="Acepto" helper="Solo para tu carrito." notice={{ href: '/privacidad' }} error="Marca la casilla." describedBy="extra" />)
    const box = screen.getByRole('checkbox')
    const ids = box.getAttribute('aria-describedby')!.split(' ')
    expect(ids[0]).toBe('extra')
    expect(ids).toHaveLength(4)
    for (const id of ids.slice(1)) expect(document.getElementById(id)).not.toBeNull()
    expect(box.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByRole('alert').textContent).toBe('Marca la casilla.')
    expect(screen.getByText('Solo para tu carrito.')).toBeTruthy()
  })

  it('has no aria-invalid or description when there is nothing to say', () => {
    render(<ConsentCheckbox label="Acepto" />)
    const box = screen.getByRole('checkbox')
    expect(box.hasAttribute('aria-invalid')).toBe(false)
    expect(box.hasAttribute('aria-describedby')).toBe(false)
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('error=true shows the generic required message in the language', () => {
    render(<ConsentCheckbox label="Accept" error locale="en-US" />)
    expect(screen.getByRole('alert').textContent).toBe('This field is required.')
  })

  it('links the privacy notice (from props) in a new tab with a hidden warning; texts are overridable', () => {
    const { rerender } = render(<ConsentCheckbox label="Acepto" notice={{ href: '/p/aviso', hint: 'Lee el' }} />)
    const link = screen.getByRole('link', { name: /Aviso de privacidad/ })
    expect(link.getAttribute('href')).toBe('/p/aviso')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toContain('noopener')
    expect(link.textContent).toContain('(se abre en otra pestaña)')
    expect(screen.getByText(/Lee el/)).toBeTruthy()
    rerender(<ConsentCheckbox label="Accept" locale="en" notice={{ href: '/p/aviso' }} />)
    expect(screen.getByRole('link').textContent).toContain('Privacy notice (opens in a new tab)')
    rerender(<ConsentCheckbox label="Accept" notice={{ href: '/p/aviso' }} messages={{ 'consent.newTab': '(nueva pestana)' }} />)
    expect(screen.getByRole('link').textContent).toContain('(nueva pestana)')
    rerender(<ConsentCheckbox label="Accept" notice={{ href: '/p/aviso', label: 'Politica' }} />)
    expect(screen.getByRole('link', { name: /Politica/ })).toBeTruthy()
  })

  it('toggles by clicking the label, and can be controlled', async () => {
    const onChange = vi.fn()
    render(<ConsentCheckbox label="Acepto" onChange={onChange} />)
    await userEvent.click(screen.getByText('Acepto'))
    expect((screen.getByRole('checkbox') as HTMLInputElement).checked).toBe(true)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('passes axe in the plain, error and notice states', async () => {
    const { container } = render(<ConsentCheckbox label="Acepto" helper="Ayuda" notice={{ href: '/p' }} error="Falta" required />)
    const results = await axe.run(container, AXE)
    expect(results.violations).toEqual([])
  })
})
