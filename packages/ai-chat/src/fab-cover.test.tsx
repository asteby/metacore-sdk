// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { FAB_COVERED_CLASS, useDraggableFab } from './use-draggable-fab'

afterEach(() => {
  cleanup()
  document.body.innerHTML = ''
})

describe('chat button and the layers of the page', () => {
  it('stays above the bottom dock of the host', () => {
    let bottom: unknown
    function Probe() {
      bottom = useDraggableFab({ bottom: 24, right: 24 }).fabStyle.bottom
      return null
    }
    render(<Probe />)
    expect(bottom).toBe('max(24px, calc(var(--app-bottombar-h, 0px) + 16px))')
  })

  it('hides on phones only behind layers that cover the page', () => {
    const m = /^max-md:\[body:has\((.+)\)_&\]:hidden$/.exec(FAB_COVERED_CLASS)
    expect(m).not.toBeNull()
    const covered = (html: string) => {
      document.body.innerHTML = html
      return document.querySelector(m![1]!) !== null
    }
    expect(covered('<div role="dialog" data-mobile-fullscreen=""></div>')).toBe(true)
    expect(covered('<div data-surface="cover" class="absolute"></div>')).toBe(true)
    // Sticky tabs are part of the page.
    expect(covered('<div data-surface="cover" class="sticky top-0"></div>')).toBe(false)
    expect(covered('<div role="dialog"></div>')).toBe(false)
  })
})
