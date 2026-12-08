import type { EventName, EventProps } from '@asteby/storefront/analytics'

/** The markup contract: a store tags what it wants measured; nothing is inferred from text or position. */
export const TRACK_ATTRS = {
  /** Stable id of a call to action (`data-sf-track="hero-cta"`). */
  track: 'data-sf-track',
  /** `link | button | banner | menu | brand`; derived from the element when absent. */
  kind: 'data-sf-kind',
  /** Marks a page section (`data-sf-section="featured_products"`); with `-index` and `-block` it feeds `section.view`. */
  section: 'data-sf-section',
  index: 'data-sf-index',
  block: 'data-sf-block',
  /** Route id of the destination of an internal link. */
  dest: 'data-sf-dest',
} as const

export type AutocaptureOptions = {
  emit: <N extends EventName>(name: N, props: EventProps<N>) => void
  /** Called after `page.leave` when the page is hidden: the client flushes there. */
  onHide?: () => void
  /** A section counts as seen after this long at >= 50% visible. */
  sectionMs?: number
  /** Scroll depth is reported in steps of this many percent. */
  scrollStep?: number
}

export type Autocapture = {
  /** Look for new `data-sf-section` elements and reset the per-page counters (call after each page view). */
  rescan(): void
  /** Emit `page.leave` for the current page and reset its counters (call before the next page view). */
  leave(): void
  stop(): void
}

const attr = (el: Element | null | undefined, name: string) => el?.getAttribute(name) ?? undefined
const num = (v: string | undefined) => (v === undefined || v.trim() === '' ? undefined : Number(v))

/**
 * One delegated click listener, one visibility listener, one passive scroll listener (sampled per frame, only the maximum
 * is kept) and one IntersectionObserver. Everything is passive and nothing reads layout on the hot path.
 */
export function startAutocapture(o: AutocaptureOptions): Autocapture {
  const sectionMs = o.sectionMs ?? 1000
  const step = o.scrollStep ?? 10
  const seen = new Set<Element>()
  const timers = new Map<Element, ReturnType<typeof setTimeout>>()
  let maxPct = 0
  let dwell = 0
  let since: number | null = typeof document !== 'undefined' && document.visibilityState === 'hidden' ? null : Date.now()
  let frame = 0

  const onClick = (ev: MouseEvent) => {
    const t = ev.target as Element | null
    if (!t?.closest) return
    const el = t.closest(`[${TRACK_ATTRS.track}]`)
    const a = t.closest('a[href]') as HTMLAnchorElement | null
    const external = !!a && /^https?:$/.test(a.protocol) && a.hostname !== location.hostname
    if (el) {
      o.emit('click.cta', {
        target_id: attr(el, TRACK_ATTRS.track),
        target_kind: (attr(el, TRACK_ATTRS.kind) ?? (el.tagName === 'A' ? 'link' : el.tagName === 'BUTTON' ? 'button' : undefined)) as EventProps<'click.cta'>['target_kind'],
        section_id: attr(el.closest(`[${TRACK_ATTRS.section}]`), TRACK_ATTRS.section),
        dest_route: external ? 'external' : attr(el, TRACK_ATTRS.dest),
      })
    }
    if (external) o.emit('click.outbound', { dest_host: a.hostname })
  }

  const onScroll = () => {
    if (frame) return
    frame = requestAnimationFrame(() => {
      frame = 0
      const root = document.documentElement
      const total = root.scrollHeight
      if (total > 0) maxPct = Math.max(maxPct, Math.min(100, ((window.scrollY + window.innerHeight) / total) * 100))
    })
  }

  const leave = () => {
    const now = Date.now()
    if (since !== null) { dwell += now - since; since = now }
    o.emit('page.leave', { dwell_ms: dwell, scroll_max_pct: Math.floor(maxPct / step) * step, sections_seen: seen.size })
    dwell = 0
    maxPct = 0
    seen.clear()
  }

  // `visibilitychange:hidden` and `pagehide` both fire when a page goes away: the leave is emitted once.
  let gone = false
  const hide = () => {
    if (!gone) {
      gone = true
      leave()
      since = null
    }
    o.onHide?.()
  }
  const onVisibility = () => {
    if (document.visibilityState === 'hidden') hide()
    else {
      gone = false
      since = Date.now()
    }
  }

  const io =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const { target, isIntersecting, intersectionRatio } of entries) {
              const visible = isIntersecting && intersectionRatio >= 0.5
              if (!visible) {
                clearTimeout(timers.get(target))
                timers.delete(target)
              } else if (!seen.has(target) && !timers.has(target)) {
                timers.set(
                  target,
                  setTimeout(() => {
                    timers.delete(target)
                    seen.add(target)
                    o.emit('section.view', { section_id: attr(target, TRACK_ATTRS.section), index: num(attr(target, TRACK_ATTRS.index)), block_id: attr(target, TRACK_ATTRS.block) })
                  }, sectionMs),
                )
              }
            }
          },
          { threshold: [0, 0.5] },
        )

  document.addEventListener('click', onClick, { capture: true, passive: true })
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pagehide', hide)

  return {
    rescan() {
      gone = false
      for (const t of timers.values()) clearTimeout(t)
      timers.clear()
      seen.clear()
      if (io) document.querySelectorAll(`[${TRACK_ATTRS.section}]`).forEach((el) => { io.unobserve(el); io.observe(el) })
    },
    leave,
    stop() {
      document.removeEventListener('click', onClick, { capture: true })
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('pagehide', hide)
      io?.disconnect()
      for (const t of timers.values()) clearTimeout(t)
      cancelAnimationFrame(frame)
    },
  }
}
