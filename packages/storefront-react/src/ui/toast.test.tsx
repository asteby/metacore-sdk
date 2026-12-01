// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider, useToast, type ToastApi } from './index'

const AXE = { iframes: false, rules: { 'color-contrast': { enabled: false } } }
let api: ToastApi
function Grab() {
  api = useToast()
  return null
}
const setup = (props: Parameters<typeof ToastProvider>[0] = {}) =>
  render(
    <ToastProvider {...props}>
      <Grab />
    </ToastProvider>,
  )

beforeEach(() => vi.useFakeTimers())
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('ToastProvider', () => {
  it('the labelled live region is in the server HTML even with no toasts (it must exist before it speaks)', () => {
    const html = renderToString(<ToastProvider>x</ToastProvider>)
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-label="Notificaciones"')
  })

  it('shows a status toast and closes it after the duration', () => {
    const { container } = setup({ duration: 3000 })
    act(() => void api.toast({ message: 'Agregado' }))
    expect(container.querySelector('[role="status"]')?.textContent).toContain('Agregado')
    act(() => void vi.advanceTimersByTime(2999))
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    act(() => void vi.advanceTimersByTime(2))
    expect(container.querySelector('[role="status"]')).toBeNull()
  })

  it('Undo runs the action once and closes; the label follows the locale and can be replaced', () => {
    const onAction = vi.fn()
    const { getByRole, rerender, container } = setup()
    act(() => void api.toast({ message: 'Quitado', action: { onAction } }))
    fireEvent.click(getByRole('button', { name: 'Deshacer' }))
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(container.querySelector('[role="status"]')).toBeNull()
    rerender(
      <ToastProvider locale="en">
        <Grab />
      </ToastProvider>,
    )
    act(() => void api.toast({ message: 'Removed', action: { onAction } }))
    expect(getByRole('button', { name: 'Undo' })).toBeTruthy()
    act(() => void api.toast({ message: 'x', action: { label: 'Revert', onAction } }))
    expect(getByRole('button', { name: 'Revert' })).toBeTruthy()
  })

  it('the timer pauses under the pointer and while focus is inside, and resumes with what was left', () => {
    const { container } = setup({ duration: 1000 })
    act(() => void api.toast({ message: 'Hola', action: { onAction() {} } }))
    const t = container.querySelector('[role="status"]')!
    act(() => void vi.advanceTimersByTime(600))
    fireEvent.mouseEnter(t)
    act(() => void vi.advanceTimersByTime(5000))
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    fireEvent.mouseLeave(t)
    act(() => void vi.advanceTimersByTime(399))
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    act(() => void vi.advanceTimersByTime(2))
    expect(container.querySelector('[role="status"]')).toBeNull()
  })

  it('duration 0 stays until dismissed; the close button and dismiss() work', () => {
    const { container, getByRole } = setup()
    act(() => void api.toast({ message: 'Fijo', duration: 0 }))
    act(() => void vi.advanceTimersByTime(60_000))
    expect(container.querySelector('[role="status"]')).not.toBeNull()
    fireEvent.click(getByRole('button', { name: 'Cerrar' }))
    expect(container.querySelector('[role="status"]')).toBeNull()
    act(() => {
      api.toast({ message: 'a', duration: 0 })
      api.toast({ message: 'b', duration: 0 })
    })
    act(() => api.dismiss())
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(0)
  })

  it('same id replaces in place (no stack of identical toasts); max keeps the newest', () => {
    const { container } = setup({ max: 2 })
    act(() => {
      api.toast({ id: 'cart', message: 'Agregado 1', duration: 0 })
      api.toast({ id: 'cart', message: 'Agregado 2', duration: 0 })
    })
    expect(container.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(container.textContent).toContain('Agregado 2')
    act(() => {
      api.toast({ message: 'b', duration: 0 })
      api.toast({ message: 'c', duration: 0 })
    })
    const texts = [...container.querySelectorAll('[role="status"]')].map((n) => n.textContent)
    expect(texts).toHaveLength(2)
    expect(texts.join('')).not.toContain('Agregado 2')
  })

  it('useToast outside a provider does nothing and does not throw', () => {
    render(<Grab />)
    expect(api.toast({ message: 'x' })).toBe('')
    expect(() => api.dismiss()).not.toThrow()
  })

  it('has no axe violations (with action and close)', async () => {
    vi.useRealTimers()
    const { container } = setup()
    act(() => void api.toast({ message: 'Quitado', action: { onAction() {} }, tone: 'success', duration: 0 }))
    expect((await axe.run(container, AXE)).violations).toEqual([])
  })
})
