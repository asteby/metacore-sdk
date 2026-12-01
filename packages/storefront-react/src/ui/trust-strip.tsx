import type { ReactNode } from 'react'
import { cx } from './messages'

export type TrustItem = {
  key?: string
  /** Drawn by the store (decorative). */
  icon?: ReactNode
  label: ReactNode
  /** Second, smaller line. */
  description?: ReactNode
}

export type TrustStripClassNames = Partial<Record<'root' | 'item' | 'icon' | 'label' | 'description', string>>

export type TrustStripProps = {
  /** What the store says about itself. Comes from the store content (OPS): the SDK writes no claim of its own. */
  items: readonly TrustItem[]
  /** Accessible name of the list, when it helps (e.g. "Why buy here"). */
  label?: string
  className?: string
  classNames?: TrustStripClassNames
}

/**
 * Strip of short trust points (icon + text), a plain list: all in one row on wide screens, a scrolling row on narrow
 * ones (CSS). Content-agnostic: every word comes from the caller, so the SDK never makes a claim for the store.
 */
export function TrustStrip({ items, label, className, classNames = {} }: TrustStripProps) {
  if (items.length === 0) return null
  return (
    <ul data-sf-trust-strip="" aria-label={label} className={cx(className, classNames.root)}>
      {items.map((item, i) => (
        <li key={item.key ?? i} data-sf-trust-item="" className={classNames.item}>
          {item.icon ? (
            <span aria-hidden="true" className={classNames.icon}>
              {item.icon}
            </span>
          ) : null}
          <span data-sf-trust-label="" className={classNames.label}>
            {item.label}
          </span>
          {item.description ? (
            <span data-sf-trust-description="" className={classNames.description}>
              {item.description}
            </span>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
