import type { ReactNode } from 'react'
import { cx } from './messages'

export type PillTabItem = {
  key: string
  label: ReactNode
  href: string
  /** Number next to the label (products in the category...). Hidden when undefined. */
  count?: number
  icon?: ReactNode
}

export type PillTabsClassNames = Partial<Record<'root' | 'list' | 'item' | 'link' | 'count', string>>

export type PillTabsProps = {
  items: readonly PillTabItem[]
  /** `key` of the current item: it gets `aria-current="page"` (decided by the URL, so the server HTML already has it). */
  current?: string
  /** Accessible name of the navigation (required: the tabs have no visible heading). */
  label: string
  /** `pill`: separate chips (filters of a page). `segmented`: one joined control (views of a page). Default `pill`. */
  variant?: 'pill' | 'segmented'
  renderLink?: (item: PillTabItem, props: { className?: string; children: ReactNode; 'aria-current'?: 'page' }) => ReactNode
  className?: string
  classNames?: PillTabsClassNames
}

/**
 * Pill tabs / segmented links: a row of LINKS (each option is a URL, so it works without JavaScript, can be shared and
 * the back button behaves) with `aria-current` on the current one. Scrolls sideways when it does not fit; 44 px targets.
 * Not an ARIA tablist on purpose: these navigate, they do not swap panels in place.
 */
export function PillTabs({ items, current, label, variant = 'pill', renderLink, className, classNames = {} }: PillTabsProps) {
  if (items.length === 0) return null
  return (
    <nav aria-label={label} data-sf-pill-tabs="" data-variant={variant} className={cx(className, classNames.root)}>
      <ul className={classNames.list}>
        {items.map((item) => {
          const active = item.key === current
          const props = {
            className: classNames.link,
            'aria-current': active ? ('page' as const) : undefined,
            children: (
              <>
                {item.icon ? <span aria-hidden="true">{item.icon}</span> : null}
                {item.label}
                {item.count !== undefined ? (
                  <span data-sf-pill-count="" className={classNames.count}>
                    {item.count}
                  </span>
                ) : null}
              </>
            ),
          }
          return (
            <li key={item.key} data-active={active ? '' : undefined} className={classNames.item}>
              {renderLink ? renderLink(item, props) : <a href={item.href} {...props} />}
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
