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

function mockMotion(reduced: boolean) {
  window.matchMedia = ((q: string) => ({ matches: reduced && q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia
}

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
