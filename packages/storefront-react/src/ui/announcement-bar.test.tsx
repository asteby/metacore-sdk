// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { renderToString } from 'react-dom/server'
import axe from 'axe-core'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AnnouncementBar } from './announcement-bar'

const items = [
  { title: 'One', url: '#' },
  { title: 'Two', url: '/two' },
  { title: 'Three', url: '' },
]

const LIST = '(min-width: 1024px)'
type Listener = () => void
let listeners: Record<string, Set<Listener>> = {}
let state = { reduced: false, wide: false }
function mockMedia(next: Partial<typeof state> = {}) {
  state = { reduced: false, wide: false, ...next }
  listeners = {}
  window.matchMedia = ((q: string) => ({
    get matches() {
      return (q.includes('reduce') && state.reduced) || (q === LIST && state.wide)
    },
    media: q,
    addEventListener: (_: string, l: Listener) => void (listeners[q] ??= new Set()).add(l),
    removeEventListener: (_: string, l: Listener) => void listeners[q]?.delete(l),
  })) as unknown as typeof window.matchMedia
}
const mockMotion = (reduced: boolean) => mockMedia({ reduced })
const changeMedia = (next: Partial<typeof state>) =>
  act(() => {
    state = { ...state, ...next }
    for (const set of Object.values(listeners)) set.forEach((l) => l())
  })

beforeEach(() => {
  vi.useFakeTimers()
  mockMotion(false)
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

const text = (c: HTMLElement) => c.querySelector('[data-sf-announcement-text]')?.textContent

describe('AnnouncementBar', () => {
  it('renders nothing without items', () => {
    expect(renderToString(<AnnouncementBar items={[]} label="x" />)).toBe('')
  })

  it('server HTML is the first message inside a labelled region (works without JavaScript)', () => {
    const html = renderToString(<AnnouncementBar items={items} label="Store news" />)
    expect(html).toContain('role="region"')
    expect(html).toContain('aria-label="Store news"')
    expect(html).toContain('One')
    expect(html).not.toContain('Two')
    expect(html).not.toContain('href="#"')
  })

  it('rotates every interval and wraps around', () => {
    const { container } = render(<AnnouncementBar items={items} label="n" intervalMs={1000} />)
    expect(text(container)).toBe('One')
    act(() => void vi.advanceTimersByTime(1000))
    expect(text(container)).toBe('Two')
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/two')
    act(() => void vi.advanceTimersByTime(2000))
    expect(text(container)).toBe('One')
  })

  it('does not rotate with prefers-reduced-motion', () => {
    mockMotion(true)
    const { container } = render(<AnnouncementBar items={items} label="n" intervalMs={1000} />)
    act(() => void vi.advanceTimersByTime(10_000))
    expect(text(container)).toBe('One')
  })

  it('does not rotate a single message', () => {
    const { container } = render(<AnnouncementBar items={[items[1]!]} label="n" intervalMs={1000} />)
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('Two')
    expect(container.querySelector('[aria-live]')?.getAttribute('aria-live')).toBe('off')
  })

  it('pauses on pointer and on focus, and resumes after', () => {
    const { container } = render(<AnnouncementBar items={items} label="n" intervalMs={1000} start={<button>go</button>} />)
    const region = container.querySelector('[role=region]') as HTMLElement
    fireEvent.mouseEnter(region)
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('One')
    expect(container.querySelector('[aria-live]')?.getAttribute('aria-live')).toBe('polite')
    fireEvent.mouseLeave(region)
    act(() => void vi.advanceTimersByTime(1000))
    expect(text(container)).toBe('Two')
    fireEvent.focus(container.querySelector('button')!)
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('Two')
    fireEvent.blur(container.querySelector('button')!)
    act(() => void vi.advanceTimersByTime(1000))
    expect(text(container)).toBe('Three')
  })

  it('uses renderLink, renderIcon, start and end slots', () => {
    const { container } = render(
      <AnnouncementBar
        items={[items[1]!]}
        label="n"
        renderLink={(item, p) => (
          <a data-router href={item.url} className={p.className}>
            {p.children}
          </a>
        )}
        renderIcon={(item) => <svg data-icon={item.title} aria-hidden="true" />}
        start={<span>S</span>}
        end={<span>E</span>}
      />,
    )
    expect(container.querySelector('a[data-router]')).not.toBeNull()
    expect(container.querySelector('[data-icon=Two]')).not.toBeNull()
    expect(container.textContent).toBe('STwoE')
  })

  it('has no accessibility violations', async () => {
    vi.useRealTimers()
    const { container } = render(<AnnouncementBar items={items.slice(0, 2)} label="Store news" />)
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(r.violations).toEqual([])
  })
})

describe('AnnouncementBar: pause is hover OR focus, each on its own', () => {
  it('leaving with the mouse while focus stays inside keeps it stopped', () => {
    const { container } = render(<AnnouncementBar items={items} label="n" intervalMs={1000} start={<button>go</button>} />)
    const region = container.querySelector('[role=region]') as HTMLElement
    fireEvent.focus(container.querySelector('button')!)
    fireEvent.mouseEnter(region)
    fireEvent.mouseLeave(region)
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('One')
    expect(region.hasAttribute('data-paused')).toBe(true)
  })
  it('blurring while the pointer is still over the bar keeps it stopped', () => {
    const { container } = render(<AnnouncementBar items={items} label="n" intervalMs={1000} start={<button>go</button>} />)
    const region = container.querySelector('[role=region]') as HTMLElement
    fireEvent.mouseEnter(region)
    fireEvent.focus(container.querySelector('button')!)
    fireEvent.blur(container.querySelector('button')!)
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('One')
  })
  it('focus moving between two things inside the bar is not leaving it', () => {
    const { container } = render(<AnnouncementBar items={items} label="n" intervalMs={1000} start={<button id="a">a</button>} end={<button id="b">b</button>} />)
    fireEvent.focus(container.querySelector('#a')!)
    fireEvent.blur(container.querySelector('#a')!, { relatedTarget: container.querySelector('#b') })
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('One')
  })
  it('follows prefers-reduced-motion changes after mounting', () => {
    const { container } = render(<AnnouncementBar items={items} label="n" intervalMs={1000} />)
    changeMedia({ reduced: true })
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('One')
    changeMedia({ reduced: false })
    act(() => void vi.advanceTimersByTime(1000))
    expect(text(container)).toBe('Two')
  })
})

describe('AnnouncementBar: listFrom (all messages as a list)', () => {
  const bar = (over: Partial<Parameters<typeof AnnouncementBar>[0]> = {}) => <AnnouncementBar items={items} label="n" intervalMs={1000} listFrom={LIST} {...over} />

  it('without listFrom there is no list and no style', () => {
    const html = renderToString(<AnnouncementBar items={items} label="n" />)
    expect(html).not.toMatch(/data-sf-announcement-list|<style|data-sf-announcement-single/)
  })

  it('SSR: first message in the rotating block, every message in the list block, and the query picks one with CSS', () => {
    const html = renderToString(bar({ separator: '|' }))
    expect(html).toContain('data-sf-announcement-single')
    expect(html).toContain('data-sf-announcement-list=')
    expect((html.match(/data-sf-announcement-list-item/g) ?? []).length).toBe(3)
    expect(html).toContain(`@media ${LIST}`)
    expect((html.match(/aria-hidden="true"/g) ?? []).length).toBe(2) // separators only between items
    expect(html).toContain('Three')
  })

  it('maxListItems caps the list', () => {
    const { container } = render(bar({ maxListItems: 2 }))
    expect(container.querySelectorAll('[data-sf-announcement-list-item]').length).toBe(2)
  })

  it('does not rotate when the query matches, and starts again when it stops matching', () => {
    mockMedia({ wide: true })
    const { container } = render(bar())
    act(() => void vi.advanceTimersByTime(5000))
    expect(text(container)).toBe('One')
    changeMedia({ wide: false })
    act(() => void vi.advanceTimersByTime(1000))
    expect(container.querySelector('[data-sf-announcement-single] [data-sf-announcement-text]')?.textContent).toBe('Two')
  })

  it('rotates below the query', () => {
    const { container } = render(bar())
    act(() => void vi.advanceTimersByTime(1000))
    expect(container.querySelector('[data-sf-announcement-single] [data-sf-announcement-text]')?.textContent).toBe('Two')
  })

  it('links in the list use renderLink and real urls only', () => {
    const { container } = render(bar({ renderLink: (i, p) => <a data-router href={i.url} className={p.className}>{p.children}</a> }))
    const list = container.querySelector('[data-sf-announcement-list]')!
    expect(list.querySelectorAll('a[data-router]').length).toBe(1)
    expect(list.querySelector('a')?.getAttribute('href')).toBe('/two')
  })

  it('an unsafe query is ignored (rotation only, no style)', () => {
    const html = renderToString(bar({ listFrom: '(min-width:1px){}</style><script>' }))
    expect(html).not.toMatch(/<style|data-sf-announcement-list/)
  })

  it('has no accessibility violations', async () => {
    vi.useRealTimers()
    const { container } = render(bar({ separator: '|' }))
    const r = await axe.run(container, { rules: { 'color-contrast': { enabled: false } } })
    expect(r.violations).toEqual([])
  })
})
