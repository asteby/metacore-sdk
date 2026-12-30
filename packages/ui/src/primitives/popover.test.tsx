// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { Command, CommandInput, CommandItem, CommandList } from './command'
import { Popover, PopoverContent, PopoverTrigger } from './popover'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const realMatchMedia = window.matchMedia
let root: Root | undefined
afterEach(async () => {
  await act(async () => root?.unmount())
  document.body.innerHTML = ''
  window.matchMedia = realMatchMedia
})
const coarse = (on: boolean) => {
  window.matchMedia = ((q: string) => ({ matches: on && q === '(pointer: coarse)', media: q, addEventListener() {}, removeEventListener() {} })) as never
}
const show = async (children: ReactNode, onOpenAutoFocus?: (e: Event) => void) => {
  root = createRoot(document.body.appendChild(document.createElement('div')))
  await act(async () =>
    root!.render(
      <Popover open>
        <PopoverTrigger>abrir</PopoverTrigger>
        <PopoverContent onOpenAutoFocus={onOpenAutoFocus}>{children}</PopoverContent>
      </Popover>
    )
  )
  // Radix focuses in effects and timers.
  await act(async () => new Promise((r) => setTimeout(r, 20)))
}
const $ = (selector: string) => document.querySelector(selector)
const list = (
  <Command>
    <CommandInput placeholder='Buscar' />
    <CommandList>
      <CommandItem>Uno</CommandItem>
    </CommandList>
  </Command>
)

describe('PopoverContent focus on open', () => {
  it('mouse: the search box takes the focus', async () => {
    coarse(false)
    await show(list)
    expect(document.activeElement).toBe($('[data-slot="command-input"]'))
  })

  it('touch: the list takes the focus, so the keyboard stays closed', async () => {
    coarse(true)
    await show(list)
    expect(document.activeElement).toBe($('[cmdk-root]'))
  })

  it('touch: a popover without a search box is unchanged', async () => {
    coarse(true)
    await show(<input aria-label='Monto' />)
    expect(document.activeElement).toBe($('[aria-label="Monto"]'))
  })

  it("the caller's preventDefault wins", async () => {
    coarse(true)
    const own = vi.fn((e: Event) => e.preventDefault())
    await show(list, own)
    expect(own).toHaveBeenCalled()
    expect(document.querySelector('[data-slot="popover-content"]')!.contains(document.activeElement)).toBe(false)
  })
})
