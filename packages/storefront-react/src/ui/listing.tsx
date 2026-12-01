import type { ElementType, ReactNode } from 'react'
import type { ActiveFilter } from './active-filters'
import { cx, fillMessage, shopMessages, type ShopMessages } from './messages'

type LinkRender = (props: { href: string; className?: string; children: ReactNode; 'aria-label'?: string }) => ReactNode
const link: LinkRender = ({ href, ...rest }) => <a href={href} {...rest} />

export type ActiveFilterChipsClassNames = Partial<Record<'root' | 'item' | 'chip' | 'clear', string>>

export type ActiveFilterChipsProps = {
  filters: readonly ActiveFilter[]
  /** Name of the list. Default: "Filtros activos" / "Active filters" by `locale`. */
  label?: string
  /** `(filterLabel) => accessible name of the remove link`. Default: "Quitar filtro: {label}". */
  removeLabel?: (filterLabel: string) => string
  clearLabel?: string
  /** Link that removes everything (see `clearFiltersHref`). Without it "clear all" is not shown. */
  clearHref?: string
  /** "Clear all" appears from this many filters. Default 2. */
  clearFrom?: number
  /** Renders a link with the app router (e.g. one that keeps the scroll). Default `<a href>`. */
  renderLink?: LinkRender
  /** Drawn inside each chip after the label, decorative (default a cross). */
  removeIcon?: ReactNode
  locale?: string | null
  messages?: Partial<ShopMessages>
  className?: string
  classNames?: ActiveFilterChipsClassNames
}

/**
 * Chips of the active filters: each one is a LINK that removes just that filter (works without JavaScript); with two or
 * more a "clear all" link. Nothing is rendered without filters.
 */
export function ActiveFilterChips({
  filters,
  label,
  removeLabel,
  clearLabel,
  clearHref,
  clearFrom = 2,
  renderLink = link,
  removeIcon = '×',
  locale,
  messages,
  className,
  classNames = {},
}: ActiveFilterChipsProps) {
  if (filters.length === 0) return null
  const m = shopMessages(locale, messages)
  return (
    <ul aria-label={label ?? m['filters.label']} data-sf-filter-chips="" className={cx(className, classNames.root)}>
      {filters.map((f) => (
        <li key={`${f.key}=${f.value}`} className={classNames.item}>
          {renderLink({
            href: f.removeHref,
            className: cx(classNames.chip),
            'aria-label': removeLabel ? removeLabel(f.label) : fillMessage(m['filters.remove'], { label: f.label }),
            children: (
              <>
                {f.label}
                <span aria-hidden="true" data-sf-filter-chip-x="">
                  {removeIcon}
                </span>
              </>
            ),
          })}
        </li>
      ))}
      {clearHref && filters.length >= clearFrom ? (
        <li data-sf-filter-clear="" className={classNames.item}>{renderLink({ href: clearHref, className: cx(classNames.clear), children: clearLabel ?? m['filters.clear'] })}</li>
      ) : null}
    </ul>
  )
}

export type ResultCountProps = {
  /** Products in this page of results. */
  count: number
  /** Products in the whole listing. When greater than `count`: "Showing {count} of {total}". */
  total?: number
  /** Number and plural formatting (BCP 47). Default `es-MX`; the texts follow the language of it. */
  locale?: string | null
  messages?: Partial<ShopMessages>
  /** Element to render. Default `p`. */
  as?: ElementType
  className?: string
}

/** "24 products" / "Showing 24 of 120", a polite live region so a screen reader hears the count change after filtering. */
export function ResultCount({ count, total, locale, messages, as: As = 'p', className }: ResultCountProps) {
  const m = shopMessages(locale, messages)
  const tag = locale || 'es-MX'
  const nf = new Intl.NumberFormat(tag)
  const word = new Intl.PluralRules(tag).select(count) === 'one' ? m['results.one'] : m['results.other']
  const text = total !== undefined && total > count ? fillMessage(m['results.range'], { shown: nf.format(count), total: nf.format(total) }) : fillMessage(word, { count: nf.format(count) })
  return (
    <As role="status" aria-live="polite" aria-atomic="true" data-sf-result-count="" className={cx(className)}>
      {text}
    </As>
  )
}

export type ListEmptyStateClassNames = Partial<Record<'root' | 'title' | 'hint' | 'action', string>>

export type ListEmptyStateProps = {
  title?: string
  hint?: string
  /** Way out: usually the link that removes the filters. */
  action?: { label?: string; href: string }
  icon?: ReactNode
  /** Element of the title. Default `h2`. */
  titleAs?: ElementType
  renderLink?: LinkRender
  locale?: string | null
  messages?: Partial<ShopMessages>
  className?: string
  classNames?: ListEmptyStateClassNames
}

/** Empty listing with an exit. Texts default to the SDK messages (es/en) and are overridden by props. */
export function ListEmptyState({ title, hint, action, icon, titleAs: Title = 'h2', renderLink = link, locale, messages, className, classNames = {} }: ListEmptyStateProps) {
  const m = shopMessages(locale, messages)
  return (
    <div data-sf-empty="" className={cx(className, classNames.root)}>
      {icon ? (
        <span aria-hidden="true" data-sf-empty-icon="">
          {icon}
        </span>
      ) : null}
      <Title data-sf-empty-title="" className={classNames.title}>
        {title ?? m['empty.title']}
      </Title>
      <p data-sf-empty-hint="" className={classNames.hint}>
        {hint ?? m['empty.hint']}
      </p>
      {action ? renderLink({ href: action.href, className: cx(classNames.action), children: action.label ?? m['empty.action'] }) : null}
    </div>
  )
}
