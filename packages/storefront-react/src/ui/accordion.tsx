import { useId, type DetailsHTMLAttributes, type ReactNode } from 'react'
import { cx } from './messages'

export type AccordionItem = {
  id: string
  title: ReactNode
  content: ReactNode
  defaultOpen?: boolean
}

export type AccordionClassNames = Partial<Record<'root' | 'item' | 'summary' | 'indicator' | 'panel', string>>

export type AccordionProps = {
  items: readonly AccordionItem[]
  /** Only one open at a time (native `name` grouping of `<details>`: no JavaScript). Default false. */
  exclusive?: boolean
  /** Drawn inside each summary after the title (decorative). Default: a CSS plus that turns into a cross when open. */
  indicator?: ReactNode
  className?: string
  classNames?: AccordionClassNames
}

/**
 * Accordion over native `<details>` / `<summary>`: keyboard, focus and screen-reader behaviour come from the browser,
 * it works without JavaScript and the closed content stays in the server HTML (searchable, indexable). `exclusive`
 * uses the native `name` group. 44 px summaries; headless (`data-sf-accordion*`) and styled by `ui.css`.
 */
export function Accordion({ items, exclusive = false, indicator, className, classNames = {} }: AccordionProps) {
  const group = useId()
  if (items.length === 0) return null
  return (
    <div data-sf-accordion="" className={cx(className, classNames.root)}>
      {items.map((item) => {
        const attrs: DetailsHTMLAttributes<HTMLDetailsElement> & { name?: string } = { open: item.defaultOpen || undefined, ...(exclusive ? { name: group } : {}) }
        return (
          <details key={item.id} data-sf-accordion-item="" className={classNames.item} {...attrs}>
            <summary data-sf-accordion-summary="" className={classNames.summary}>
              <span>{item.title}</span>
              <span aria-hidden="true" data-sf-accordion-indicator="" className={classNames.indicator}>
                {indicator}
              </span>
            </summary>
            <div data-sf-accordion-panel="" className={classNames.panel}>
              {item.content}
            </div>
          </details>
        )
      })}
    </div>
  )
}
