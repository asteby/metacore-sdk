import { useEffect, useMemo, useState, type FocusEvent, type ReactNode } from 'react'
import type { MenuItem } from '@asteby/storefront'
import { useMediaQuery } from '../use-media-query.js'
import { safeMediaQuery } from './media-query'

export type AnnouncementBarClassNames = Partial<Record<'root' | 'inner' | 'item' | 'link' | 'text' | 'start' | 'end' | 'list' | 'listItem' | 'separator', string>>

/** An announcement with an optional window: not shown before `starts_at` nor from `ends_at` (RFC 3339). */
export type Announcement = MenuItem & { starts_at?: string | null; ends_at?: string | null }

/**
 * The announcements whose window contains `now` (default: the current time). A missing or unparseable bound is open, so a
 * bad date never hides a message. Pure: the loader can call it with its own clock so server and client agree.
 */
export function activeAnnouncements<T extends Announcement>(items: readonly T[], now: number | Date = Date.now()): T[] {
  const t = typeof now === 'number' ? now : now.getTime()
  const ms = (v: string | null | undefined) => {
    const n = v ? Date.parse(v) : NaN
    return Number.isNaN(n) ? null : n
  }
  return items.filter((it) => {
    const from = ms(it.starts_at)
    const to = ms(it.ends_at)
    return (from === null || t >= from) && (to === null || t < to)
  })
}

export type AnnouncementBarProps = {
  /** Announcements (the `utility` menu of OPS; each may carry `starts_at` / `ends_at`). Empty: nothing is rendered. */
  items: readonly Announcement[]
  /** The moment the windows are judged against (ms or Date). Pass the loader time so the server HTML and the hydration agree. Default: now. */
  now?: number | Date
  /** Accessible name of the region (required: the bar has no visible heading). */
  label: string
  /** Milliseconds between messages. Default 5000. */
  intervalMs?: number
  /**
   * Media query from which ALL the messages are shown at once as a list (no rotation there), e.g. `(min-width: 1024px)`.
   * Below it (and always when omitted) one message rotates. Both layouts are in the server HTML and the query picks one
   * with CSS, so there is no flash and no hydration mismatch.
   */
  listFrom?: string
  /** Most messages in the list layout. Default: all. */
  maxListItems?: number
  /** Between two messages of the list (decorative: hidden from assistive technology). Default: nothing. */
  separator?: ReactNode
  /** CSP nonce of the `<style>` that picks the layout (only rendered with `listFrom`). */
  nonce?: string
  /** Renders the link of an item with the app router (default: `<a href>`). Only called for items with a real `url`. */
  renderLink?: (item: Announcement, props: { className?: string; children: ReactNode }) => ReactNode
  /** Icon before the text of an item (the caller decides which, e.g. a lucide icon by the item's own data). */
  renderIcon?: (item: Announcement) => ReactNode
  /** Fixed content at the start / end of the bar (phone, hours, language switch). Not part of the rotation. */
  start?: ReactNode
  end?: ReactNode
  className?: string
  classNames?: AnnouncementBarClassNames
}

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)'

const isLink = (item: Announcement) => Boolean(item.url) && item.url !== '#'

/**
 * Announcement bar. Server-rendered with the first message (so without JavaScript it is complete and the HTML never
 * changes under the reader); with two or more messages it rotates by itself, except when the visitor asks for reduced
 * motion, and with `listFrom` it shows them all as a list from that breakpoint. Rotation stops while the pointer is
 * over the bar OR focus is inside it (each one counts on its own: leaving with the mouse while focus stays keeps it
 * stopped; WCAG 2.2.2) and the rotating text is announced politely only while it is stopped. Headless: no colors, no
 * brand; dress it with `className` / `classNames` or the `data-sf-announcement` attributes.
 */
export function AnnouncementBar({
  items: all,
  now,
  label,
  intervalMs = 5000,
  listFrom,
  maxListItems,
  separator,
  nonce,
  renderLink,
  renderIcon,
  start,
  end,
  className,
  classNames = {},
}: AnnouncementBarProps) {
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focusWithin, setFocusWithin] = useState(false)
  const paused = hovered || focusWithin
  const items = useMemo(() => activeAnnouncements(all, now), [all, now])
  const query = safeMediaQuery(listFrom)
  const listActive = useMediaQuery(query)
  const reduced = useMediaQuery(REDUCED_MOTION)
  const count = items.length

  useEffect(() => {
    if (count < 2 || paused || reduced || listActive) return
    const timer = window.setInterval(() => setIndex((i) => (i + 1) % count), intervalMs)
    return () => window.clearInterval(timer)
  }, [count, paused, reduced, listActive, intervalMs])

  if (count === 0) return null

  const render = (item: Announcement) => {
    const text = (
      <>
        {renderIcon?.(item)}
        <span data-sf-announcement-text="" className={classNames.text}>
          {item.title}
        </span>
      </>
    )
    if (!isLink(item)) return text
    return renderLink ? (
      renderLink(item, { className: classNames.link, children: text })
    ) : (
      <a href={item.url} className={classNames.link}>
        {text}
      </a>
    )
  }

  const item = items[index % count] ?? items[0]!
  const rotating = (
    <div className={classNames.item} aria-live={count > 1 && paused ? 'polite' : 'off'} aria-atomic="true" key={index}>
      {render(item)}
    </div>
  )
  const listed = query ? items.slice(0, maxListItems && maxListItems > 0 ? maxListItems : undefined) : []

  return (
    <div
      role="region"
      aria-label={label}
      data-sf-announcement=""
      data-paused={paused ? '' : undefined}
      className={[className, classNames.root].filter(Boolean).join(' ') || undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocusWithin(true)}
      onBlur={(e: FocusEvent<HTMLElement>) => {
        // Focus moving between two things inside the bar is not leaving it.
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocusWithin(false)
      }}
    >
      <div className={classNames.inner} data-sf-announcement-inner="">
        {start ? <div className={classNames.start}>{start}</div> : null}
        {query ? (
          <>
            <div data-sf-announcement-single="">{rotating}</div>
            <div data-sf-announcement-list="">
              <ul className={classNames.list}>
                {listed.map((it, i) => (
                  <li key={`${i}-${it.title}`} className={classNames.listItem} data-sf-announcement-list-item="">
                    {i > 0 && separator ? (
                      <span aria-hidden="true" className={classNames.separator} data-sf-announcement-separator="">
                        {separator}
                      </span>
                    ) : null}
                    {render(it)}
                  </li>
                ))}
              </ul>
            </div>
            <style nonce={nonce} dangerouslySetInnerHTML={{ __html: `:where([data-sf-announcement-list]){display:none}@media ${query}{:where([data-sf-announcement-list]){display:revert}:where([data-sf-announcement-single]){display:none}}` }} />
          </>
        ) : (
          rotating
        )}
        {end ? <div className={classNames.end}>{end}</div> : null}
      </div>
    </div>
  )
}
