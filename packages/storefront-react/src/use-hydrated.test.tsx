// @vitest-environment happy-dom
import { cleanup, render } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { act } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useHydrated } from './use-hydrated'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
afterEach(cleanup)

function Probe() {
  return <span>{useHydrated() ? 'browser' : 'server'}</span>
}

describe('useHydrated', () => {
  it('is false when rendered on the server', () => {
    expect(renderToString(<Probe />)).toContain('server')
  })

  it('is true in a client-only render', () => {
    const { container } = render(<Probe />)
    expect(container.textContent).toBe('browser')
  })

  it('hydrates without a mismatch: the server HTML is kept first, then the browser value shows', async () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    container.innerHTML = renderToString(<Probe />)
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
    await act(async () => {
      hydrateRoot(container, <Probe />)
    })
    expect(errors).not.toHaveBeenCalled()
    expect(container.textContent).toBe('browser')
    errors.mockRestore()
    container.remove()
  })
})
