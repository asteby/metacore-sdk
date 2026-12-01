import type { ReactNode } from 'react'
import type { Product, ProductVariant } from '@asteby/storefront'
import { Image, Money } from '../components.js'
import { cx, fillMessage, shopMessages, type ShopMessages } from './messages'
import { productInitials } from './product-preview'
import { planOptionPresentation, swatchFor, type VariantPresentationConfig } from './variant-selector'
import type { ProductOptionState } from '../variants.js'

export type ProductCardAction =
  | { mode: 'add'; variant: ProductVariant }
  | { mode: 'options'; variant: null }
  | { mode: 'sold-out'; variant: null }

/**
 * What the card offers to do, from the product alone: nothing to buy -> `sold-out`; ONE sellable variant and no choice to
 * make (every option has a single value) -> `add` with that variant; anything else -> `options` (go to the product page
 * and choose). Pure, so a store can reuse it to decide a quick-add elsewhere.
 */
export function productCardAction(product: Product): ProductCardAction {
  const sellable = product.variants.filter((v) => v.available_for_sale)
  if (!product.available_for_sale || sellable.length === 0) return { mode: 'sold-out', variant: null }
  const noChoice = product.options.every((o) => new Set(o.values).size <= 1)
  if (sellable.length === 1 && (noChoice || product.variants.length === 1)) return { mode: 'add', variant: sellable[0]! }
  return { mode: 'options', variant: null }
}

export type ProductCardBadge = { label: ReactNode; tone?: 'accent' | 'sale' | 'success' | 'warning' | 'neutral' }

type LinkProps = { href: string; className?: string; children: ReactNode; 'aria-label'?: string }

export type ProductCardClassNames = Partial<
  Record<'root' | 'media' | 'badges' | 'favorite' | 'body' | 'eyebrow' | 'title' | 'link' | 'presentation' | 'swatches' | 'price' | 'action', string>
>

export type ProductCardProps = {
  product: Product
  /** Product page. */
  href: string
  /** Renders a link with the app router (default `<a href>`). */
  renderLink?: (props: LinkProps) => ReactNode
  /** Replaces the picture (a mockup, a custom image). Default: the featured image of the product. */
  media?: ReactNode
  /** Above-the-fold card: eager image. */
  priority?: boolean
  /** `sizes` of the picture. */
  imageSizes?: string
  /** Show the second photo on hover (pointer devices). Default true. */
  hoverImage?: boolean
  /** Small line above the title. Default: the category. `null` hides it. */
  eyebrow?: ReactNode
  /** Default: `product.title`. */
  title?: string
  /** Heading level of the title, so the page outline stays valid (h2 under the page title, h3 under a section). Default 3. */
  headingLevel?: 2 | 3 | 4
  /** What it is sold as ("2 lb", "30 servings"): computed by the store from its attributes. */
  presentation?: ReactNode
  badges?: readonly ProductCardBadge[]
  /** Stars and count, drawn by the store. */
  rating?: ReactNode
  /** Replaces the default price line (e.g. one with an automatic discount). */
  price?: ReactNode
  /** Corner button, usually `<FavoriteButton>`. */
  favorite?: ReactNode
  /**
   * Which option shows as thumbnails (flavor, color): its name, or a test. Default: the first option with more than one
   * value that can be drawn (`value_details`, the shop catalog or the dictionary of `swatchConfig`).
   */
  swatchOption?: string | ((option: Product['options'][number]) => boolean)
  swatchConfig?: VariantPresentationConfig
  /** Thumbnails shown before "+N more". Default 5. */
  maxSwatches?: number
  swatchSize?: number
  /**
   * Contextual action. `auto` (default): "Add" when there is nothing to choose, "Choose options" (link to the product page)
   * when there is, "Sold out" when there is nothing to buy. `none` draws no action.
   */
  action?: 'auto' | 'none'
  /** Click on "Add" (`mode: 'add'`). Without it nor `renderAction`, the card offers the product page instead. */
  onAdd?: (variant: ProductVariant) => void
  /** Replaces the action (your quick-add with its loader and toasts). Receives what `productCardAction` decided. */
  renderAction?: (ctx: { action: ProductCardAction; product: Product }) => ReactNode
  locale?: string | null
  messages?: Partial<ShopMessages>
  className?: string
  classNames?: ProductCardClassNames
}

const link = ({ href, ...rest }: LinkProps) => <a href={href} {...rest} />

/**
 * Product card for listings: stretched link on the title (ONE link per card for assistive technology, the whole card is
 * clickable), 1:1 picture with the second photo on hover, eyebrow, title, presentation, rating and price slots, flavor / color
 * thumbnails from `value_details` (through the same `Swatch` the variant selector uses), badges, a favorite slot and a
 * contextual action. No colors, brand or copy of its own: tokens, props and `shopMessages`.
 */
export function ProductCard({
  product,
  href,
  renderLink = link,
  media,
  priority = false,
  imageSizes = '(min-width: 1024px) 24vw, (min-width: 640px) 33vw, 50vw',
  hoverImage = true,
  eyebrow,
  title,
  headingLevel = 3,
  presentation,
  badges,
  rating,
  price,
  favorite,
  swatchOption,
  swatchConfig,
  maxSwatches = 5,
  swatchSize = 18,
  action: actionMode = 'auto',
  onAdd,
  renderAction,
  locale,
  messages,
  className,
  classNames = {},
}: ProductCardProps) {
  const m = shopMessages(locale, messages)
  const name = title ?? product.title
  const Heading = `h${headingLevel}` as const
  const action = productCardAction(product)
  const first = product.featured_image ?? product.images[0] ?? null
  const second = hoverImage ? product.images.find((i) => i.url !== first?.url) : undefined
  const eyebrowNode = eyebrow === undefined ? product.category?.title : eyebrow
  const priceNode = price ?? <DefaultPrice product={product} from={m['card.from']} />

  const thumbs = (() => {
    const states: ProductOptionState[] = product.options.map((o) => ({
      name: o.name,
      key: o.key,
      label: o.label,
      presentation: o.presentation,
      position: o.position,
      values: o.values.map((value) => ({ value, detail: o.value_details?.find((d) => d.value === value) })) as unknown as ProductOptionState['values'],
    }))
    const matches = (o: Product['options'][number]) => (typeof swatchOption === 'function' ? swatchOption(o) : swatchOption ? o.name === swatchOption : true)
    for (const [i, state] of states.entries()) {
      if (!matches(product.options[i]!) || state.values.length < 2) continue
      const plan = planOptionPresentation(state, swatchConfig)
      if (plan.visual === 'none') continue
      const drawn = plan.values.map((view) => ({ view, node: swatchFor(view, plan.visual, swatchSize, 'circle', undefined) })).filter((x) => x.node)
      if (drawn.length > 1) return drawn
    }
    return []
  })()

  return (
    <article data-sf-card="" data-sold-out={action.mode === 'sold-out' ? '' : undefined} className={cx(className, classNames.root)}>
      <div data-sf-card-media="" className={classNames.media}>
        {media ??
          (first ? (
            <>
              <Image data={first} alt="" sizes={imageSizes} aspectRatio="1/1" priority={priority} widths={[240, 360, 480, 720]} />
              {second ? <Image data={second} alt="" aria-hidden="true" sizes={imageSizes} aspectRatio="1/1" widths={[240, 360, 480, 720]} data-sf-card-hover="" /> : null}
            </>
          ) : (
            <span aria-hidden="true" data-sf-card-fallback="">
              {productInitials(name)}
            </span>
          ))}
        {badges && badges.length > 0 ? (
          <ul data-sf-card-badges="" className={classNames.badges}>
            {badges.map((b, i) => (
              <li key={i} data-sf-card-badge="" data-tone={b.tone ?? 'accent'}>
                {b.label}
              </li>
            ))}
          </ul>
        ) : null}
        {favorite ? (
          <div data-sf-card-favorite="" className={classNames.favorite}>
            {favorite}
          </div>
        ) : null}
      </div>
      <div data-sf-card-body="" className={classNames.body}>
        {eyebrowNode ? (
          <p data-sf-card-eyebrow="" className={classNames.eyebrow}>
            {eyebrowNode}
          </p>
        ) : null}
        <Heading data-sf-card-title="" className={classNames.title}>
          {renderLink({ href, className: cx(classNames.link), children: name })}
        </Heading>
        {presentation ? (
          <p data-sf-card-presentation="" className={classNames.presentation}>
            {presentation}
          </p>
        ) : null}
        {rating}
        {thumbs.length > 0 ? (
          <ul aria-label={m['card.options']} data-sf-card-swatches="" className={classNames.swatches}>
            {thumbs.slice(0, maxSwatches).map(({ view, node }) => (
              <li key={view.value}>
                {node}
                <span data-sf-sr-only="">{view.label}</span>
              </li>
            ))}
            {thumbs.length > maxSwatches ? (
              <li data-sf-card-more="">{fillMessage(m['card.moreOptions'], { count: thumbs.length - maxSwatches })}</li>
            ) : null}
          </ul>
        ) : null}
        <div data-sf-card-price="" className={classNames.price}>
          {priceNode}
        </div>
        {actionMode === 'none' ? null : (
          <div data-sf-card-action="" className={classNames.action}>
            {renderAction ? (
              renderAction({ action, product })
            ) : action.mode === 'sold-out' ? (
              <span data-sf-card-sold-out="">{m['card.soldOut']}</span>
            ) : action.mode === 'add' && onAdd ? (
              <button type="button" data-sf-card-button="" onClick={() => onAdd(action.variant)}>
                {m['card.add']}
              </button>
            ) : (
              renderLink({ href, className: undefined, children: m['card.chooseOptions'], 'aria-label': `${m['card.chooseOptions']}: ${name}` })
            )}
          </div>
        )}
      </div>
    </article>
  )
}

function DefaultPrice({ product, from }: { product: Product; from: string }) {
  const { min, max } = product.price_range
  const range = min.amount !== max.amount
  const compare = product.compare_at_price_range
  const onSale = compare && Number(compare.min.amount) > Number(min.amount)
  return (
    <>
      {range ? <span data-sf-card-from="">{from}</span> : null}
      <Money data={min} data-sf-card-amount="" data-sale={onSale ? '' : undefined} />
      {onSale && compare ? <Money as="del" data={compare.min} data-sf-card-compare="" /> : null}
    </>
  )
}
