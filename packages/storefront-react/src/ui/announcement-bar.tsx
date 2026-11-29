import { useEffect, useState, type ReactNode } from 'react'
import type { MenuItem } from '@asteby/storefront'

export type AnnouncementBarClassNames = Partial<Record<'root' | 'inner' | 'item' | 'link' | 'text' | 'start' | 'end', string>>

export type AnnouncementBarProps = {
  /** Announcements (the `utility` menu of OPS). Empty: nothing is rendered. */
  items: readonly MenuItem[]
  /** Accessible name of the region (required: the bar has no visible heading). */
  label: string
  /** Milliseconds between messages. Default 5000. */
  intervalMs?: number
  /** Renders the link of an item with the app router (default: `<a href>`). Only called for items with a real `url`. */
  renderLink?: (item: MenuItem, props: { className?: string; children: ReactNode }) => ReactNode
  /** Icon before the text of an item (the caller decides which, e.g. a lucide icon by the item's own data). */
  renderIcon?: (item: MenuItem) => ReactNode
  /** Fixed content at the start / end of the bar (phone, hours, language switch). Not part of the rotation. */
  start?: ReactNode
  end?: ReactNode
  className?: string
  classNames?: AnnouncementBarClassNames
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const isLink = (item: MenuItem) => Boolean(item.url) && item.url !== '#'

/**
 * Announcement bar. Server-rendered with the first message (so without JavaScript it is complete and the HTML never
 * changes under the reader); with two or more messages it rotates by itself, except when the visitor asks for reduced
 * motion. Rotation stops while the pointer is over the bar or focus is inside it (WCAG 2.2.2) and the rotating text is
 * announced politely only while it is stopped. Headless: no colors, no brand; dress it with `className` / `classNames`
 * or the `data-sf-announcement` attributes.
 */
export function AnnouncementBar({ items, label, intervalMs = 5000, renderLink, renderIcon, start, end, className, classNames = {} }: AnnouncementBarProps) {
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  const count = items.length

  useEffect(() => {
    if (count < 2 || paused) return
    if (typeof window.matchMedia === 'function' && window.matchMedia(REDUCED_MOTION).matches) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), intervalMs)
    return () => window.clearInterval(timer)
  }, [count, paused, intervalMs])

  if (count === 0) return null
  const item = items[index % count] ?? items[0]!
  const icon = renderIcon?.(item)
  const text = (
    <>
      {icon}
      <span data-sf-announcement-text="" className={classNames.text}>
        {item.title}
      </span>
    </>
  )
  const body = isLink(item) ? (
    renderLink ? (
      renderLink(item, { className: classNames.link, children: text })
    ) : (
      <a href={item.url} className={classNames.link}>
        {text}
      </a>
    )
  ) : (
    text
  )

  return (
    <div
      role="region"
      aria-label={label}
      data-sf-announcement=""
      data-paused={paused ? '' : undefined}
      className={[className, classNames.root].filter(Boolean).join(' ') || undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className={classNames.inner} data-sf-announcement-inner="">
        {start ? <div className={classNames.start}>{start}</div> : null}
        <div className={classNames.item} aria-live={count > 1 && paused ? 'polite' : 'off'} aria-atomic="true" key={index}>
          {body}
        </div>
        {end ? <div className={classNames.end}>{end}</div> : null}
      </div>
    </div>
  )
}
