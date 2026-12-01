import type { ReactNode } from 'react'
import { cx, shopMessages, type ShopMessages } from './messages'
import { safeMediaQuery } from './media-query'

export type BottomNavMatch = 'exact' | 'prefix' | ((pathname: string) => boolean)

export type BottomNavItem = {
  href: string
  label: string
  /** Already drawn by the store (the SDK ships no icon set). Decorative: the label is always visible text. */
  icon?: ReactNode
  /** `prefix` (default; `/` is always exact), `exact`, or your own test on the pathname. */
  match?: BottomNavMatch
  /** Counter on the icon (e.g. the cart); hidden when 0 / empty. */
  badge?: number | string | null
  /** What the counter means for assistive technology, e.g. "items in the cart". */
  badgeLabel?: string
}

export type BottomNavClassNames = Partial<Record<'root' | 'list' | 'item' | 'link' | 'icon' | 'label' | 'badge' | 'spacer', string>>

export type BottomNavProps = {
  items: readonly BottomNavItem[]
  /** Current pathname (from the router: it is what makes the server HTML already carry `aria-current`). */
  pathname: string
  /** Accessible name of the bar. Default: "Navegación principal" / "Main navigation" by `locale`. */
  label?: string
  /** Path prefixes where the bar is NOT rendered (e.g. the checkout). Decided by the store, nothing is built in. */
  hideOn?: readonly string[]
  /** Media query from which the bar disappears (desktop has its own header). Default `(min-width: 48rem)`. */
  hideFrom?: string
  /** Reserve the bar's height at the end of the page so it never covers content or shifts the layout. Default true. */
  reserveSpace?: boolean
  /** CSP nonce of the `<style>` that applies `hideFrom`. */
  nonce?: string
  locale?: string | null
  messages?: Partial<ShopMessages>
  /** Renders a link with the app router (default `<a href>`). */
  renderLink?: (item: BottomNavItem, props: { className?: string; children: ReactNode; 'aria-current'?: 'page' }) => ReactNode
  className?: string
  classNames?: BottomNavClassNames
}

const clean = (p: string) => {
  const path = (p.split(/[?#]/)[0] ?? '') || '/'
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

/** Whether `pathname` is inside the section a link points to. Pure: usable outside the component. */
export function isActivePath(pathname: string, href: string, match: BottomNavMatch = 'prefix'): boolean {
  if (typeof match === 'function') return match(pathname)
  const here = clean(pathname)
  const target = clean(href)
  if (match === 'exact' || target === '/') return here === target
  return here === target || here.startsWith(`${target}/`)
}

/**
 * Mobile bottom navigation. Server-rendered (links, `aria-current="page"` on the section you are in; no JavaScript),
 * 44 px targets, iPhone safe-area padding and a spacer that reserves its height so nothing jumps or hides behind it.
 * Shown below `hideFrom` only (CSS, in the server HTML), and not at all on the routes in `hideOn`. Headless: dress it
 * with `className` / `classNames` or the `data-sf-bottom-nav*` attributes; `ui.css` styles it with the store tokens.
 */
export function BottomNav({
  items,
  pathname,
  label,
  hideOn,
  hideFrom = '(min-width: 48rem)',
  reserveSpace = true,
  nonce,
  locale,
  messages,
  renderLink,
  className,
  classNames = {},
}: BottomNavProps) {
  if (items.length === 0 || hideOn?.some((p) => isActivePath(pathname, p, 'prefix'))) return null
  const m = shopMessages(locale, messages)
  const query = safeMediaQuery(hideFrom)
  return (
    <>
      <nav aria-label={label ?? m['nav.main']} data-sf-bottom-nav="" className={cx(className, classNames.root)}>
        <ul className={classNames.list}>
          {items.map((item) => {
            const active = isActivePath(pathname, item.href, item.match)
            const badge = item.badge === 0 || item.badge === '' || item.badge == null ? null : item.badge
            const inner = (
              <>
                {item.icon ? (
                  <span aria-hidden="true" data-sf-bottom-nav-icon="" className={classNames.icon}>
                    {item.icon}
                  </span>
                ) : null}
                <span data-sf-bottom-nav-label="" className={classNames.label}>
                  {item.label}
                </span>
                {badge !== null ? (
                  <span data-sf-bottom-nav-badge="" className={classNames.badge}>
                    <span aria-hidden="true">{badge}</span>
                    <span data-sf-sr-only="">{`${badge}${item.badgeLabel ? ` ${item.badgeLabel}` : ''}`}</span>
                  </span>
                ) : null}
              </>
            )
            const props = { className: classNames.link, children: inner, 'aria-current': active ? ('page' as const) : undefined }
            return (
              <li key={item.href} data-active={active ? '' : undefined} className={classNames.item}>
                {renderLink ? renderLink(item, props) : <a href={item.href} {...props} />}
              </li>
            )
          })}
        </ul>
      </nav>
      {reserveSpace ? <div aria-hidden="true" data-sf-bottom-nav-spacer="" className={classNames.spacer} /> : null}
      {query ? <style nonce={nonce} dangerouslySetInnerHTML={{ __html: `@media ${query}{:where([data-sf-bottom-nav],[data-sf-bottom-nav-spacer]){display:none}}` }} /> : null}
    </>
  )
}
