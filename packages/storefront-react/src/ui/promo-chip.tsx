import type { ReactNode } from 'react'
import { cx } from './messages'

export type PromoChipTone = 'neutral' | 'accent' | 'success' | 'warning' | 'sale'

export type PromoChipProps = {
  /** The offer, in the store's words. */
  children: ReactNode
  /** The figure that sells it, drawn as a tag next to the text. */
  value?: ReactNode
  icon?: ReactNode
  /** Color family (all from the semantic tokens). Default `accent`. */
  tone?: PromoChipTone
  /** Makes the chip a link. */
  href?: string
  renderLink?: (props: { href: string; children: ReactNode }) => ReactNode
  className?: string
}

/** Small offer chip (text + figure), a link when it has `href`. Colors come from the tokens, so it follows the theme. */
export function PromoChip({ children, value, icon, tone = 'accent', href, renderLink, className }: PromoChipProps) {
  const body = (
    <>
      {icon ? <span aria-hidden="true">{icon}</span> : null}
      <span data-sf-promo-chip-text="">{children}</span>
      {value ? <span data-sf-promo-chip-value="">{value}</span> : null}
    </>
  )
  return (
    <span data-sf-promo-chip="" data-tone={tone} data-link={href ? '' : undefined} className={cx(className)}>
      {href ? renderLink ? renderLink({ href, children: body }) : <a href={href}>{body}</a> : body}
    </span>
  )
}
