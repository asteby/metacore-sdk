import * as React from 'react'
import { Package } from 'lucide-react'
import { Card } from '@/primitives/card'
import { cn } from '@/lib/utils'

export type ProductTileLayout = 'card' | 'compact' | 'row'

/** Supported layouts. Addons read it to detect whether the host's version has `layout`. */
export const PRODUCT_TILE_LAYOUTS: readonly ProductTileLayout[] = ['card', 'compact', 'row']

export type ProductTileProps = {
  title: string
  subtitle?: string | null
  /** Already-formatted price / cost line (caller owns currency). */
  price: React.ReactNode
  imageUrl?: string | null
  /**
   * How the image fills its box. 'cover' (default, unchanged) crops to fill —
   * fine for photos shot to the tile's aspect ratio (food, apparel on a
   * model). 'contain' shows the WHOLE image uncropped, letterboxed on
   * `bg-muted` — use it for catalog/product shots that aren't pre-cropped to
   * 4:3 (e.g. a round tire photo, a logo, packaging on white), where 'cover'
   * would slice off the edges.
   */
  imageFit?: 'cover' | 'contain'
  /**
   * 'card' (default): image on top, text below. 'compact': narrow tile for
   * phones, no image box when there is no image. 'row': one line per product
   * with a thumbnail only when there is an image.
   */
  layout?: ProductTileLayout
  /**
   * 'row' only: controls at the right edge (stepper, add button), at least
   * 44x44. They sit beside the clickable area, so using them never triggers
   * `onClick`, and they stay enabled when the tile is `disabled`. In 'row',
   * put every interactive control here, not in `footer` or `badge`.
   */
  trailing?: React.ReactNode
  /** CSS aspect-ratio of the image box (default '4 / 3', '1 / 1' in 'compact'; unused in 'row'). */
  imageAspect?: string
  /** Product code / SKU, shown in mono under the title (alongside subtitle). */
  code?: string | null
  /** Free footer row under the price (stock line, unit, quick actions). */
  footer?: React.ReactNode
  disabled?: boolean
  /** Corner overlay (stock badge, etc.). */
  badge?: React.ReactNode
  /** Hover affordance (e.g. +), 'card' only. Shown only when not disabled. */
  hoverAction?: React.ReactNode
  onClick?: () => void
  className?: string
}

/**
 * Dense product card for till grids (POS / purchases). Presentation-only —
 * pricing, stock rules and add-to-cart live in the addon.
 *
 * Uses inline `aspectRatio` (not Tailwind `aspect-*`) so federated remotes
 * keep the ratio even when the host CSS scanner misses arbitrary utilities.
 */
export function ProductTile({ layout = 'card', trailing, ...props }: ProductTileProps) {
  if (layout === 'row') return <ProductTileRow {...props} trailing={trailing} />
  if (layout === 'compact') return <ProductTileCompact {...props} />
  return <ProductTileCard {...props} />
}

type TileProps = Omit<ProductTileProps, 'layout' | 'trailing'>

function ProductTileCard({
  title,
  subtitle,
  price,
  imageUrl,
  imageFit = 'cover',
  imageAspect = '4 / 3',
  code,
  footer,
  disabled = false,
  badge,
  hoverAction,
  onClick,
  className,
}: TileProps) {
  return (
    <div style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 220px' }}>
    <Card
      className={cn(
        'group flex flex-col gap-0 overflow-hidden p-0 py-0 transition-all duration-200',
        disabled
          ? 'cursor-not-allowed opacity-50'
          : 'hover:border-primary/40 cursor-pointer hover:shadow-md active:scale-[0.98]',
        className
      )}
      onClick={disabled ? undefined : onClick}
    >
      <div
        className='bg-muted relative w-full overflow-hidden'
        style={{ aspectRatio: imageAspect }}
      >
        {imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- till tiles are host-agnostic
          <img
            src={imageUrl}
            alt={title}
            loading="lazy"
            decoding="async"
            className={cn(
              'size-full',
              imageFit === 'contain' ? 'object-contain p-2' : 'object-cover'
            )}
          />
        ) : (
          <div className='flex size-full items-center justify-center'>
            <Package className='text-muted-foreground size-10 opacity-40' />
          </div>
        )}
        {badge ? (
          <div className='absolute top-2 right-2'>{badge}</div>
        ) : hoverAction && !disabled ? (
          <div
            className={cn(
              'bg-primary text-primary-foreground absolute top-2 right-2 flex size-7 items-center justify-center rounded-full opacity-0 shadow transition-opacity',
              'group-hover:opacity-100'
            )}
          >
            {hoverAction}
          </div>
        ) : null}
      </div>
      <div className='flex flex-col gap-0.5 p-2.5'>
        <span className='text-card-foreground line-clamp-2 text-sm leading-tight font-medium'>
          {title}
        </span>
        {subtitle ? (
          <span className='text-muted-foreground truncate font-mono text-xs'>
            {subtitle}
          </span>
        ) : null}
        {code ? (
          <span className='text-muted-foreground truncate font-mono text-xs'>
            {code}
          </span>
        ) : null}
        <div className='text-sm'>{price}</div>
        {footer ? <div className='text-muted-foreground text-xs'>{footer}</div> : null}
      </div>
    </Card>
    </div>
  )
}

/** Narrow tile for phone grids (three or more per line). */
function ProductTileCompact({
  title,
  subtitle,
  price,
  imageUrl,
  imageFit = 'cover',
  imageAspect = '1 / 1',
  code,
  footer,
  disabled = false,
  badge,
  onClick,
  className,
}: TileProps) {
  return (
    <div data-layout='compact' style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 160px' }}>
      <Card
        className={cn(
          'flex h-full flex-col gap-0 overflow-hidden p-0 py-0 transition-all duration-200',
          disabled
            ? 'cursor-not-allowed opacity-50'
            : 'hover:border-primary/40 cursor-pointer active:scale-[0.98]',
          className
        )}
        onClick={disabled ? undefined : onClick}
      >
        {imageUrl ? (
          <div
            className='bg-muted relative w-full overflow-hidden'
            style={{ aspectRatio: imageAspect }}
          >
            <img
              src={imageUrl}
              alt={title}
              loading='lazy'
              decoding='async'
              className={cn(
                'size-full',
                imageFit === 'contain' ? 'object-contain p-1' : 'object-cover'
              )}
            />
            {badge ? <div className='absolute top-1 right-1'>{badge}</div> : null}
          </div>
        ) : null}
        <div className='flex min-w-0 flex-1 flex-col gap-0.5 p-2'>
          {badge && !imageUrl ? <div className='flex justify-end'>{badge}</div> : null}
          <span
            className='text-card-foreground line-clamp-2 leading-tight font-medium break-words'
            style={{ fontSize: 13 }}
          >
            {title}
          </span>
          {subtitle ? (
            <span className='text-muted-foreground truncate font-mono text-xs'>{subtitle}</span>
          ) : null}
          {code ? (
            <span className='text-muted-foreground truncate font-mono text-xs'>{code}</span>
          ) : null}
          <div className='text-sm'>{price}</div>
          {footer ? <div className='text-muted-foreground text-xs'>{footer}</div> : null}
        </div>
      </Card>
    </div>
  )
}

/** One product per line: `[thumbnail] title / code footer … price [trailing]`. */
function ProductTileRow({
  title,
  subtitle,
  price,
  imageUrl,
  imageFit = 'cover',
  code,
  footer,
  disabled = false,
  badge,
  onClick,
  className,
  trailing,
}: TileProps & Pick<ProductTileProps, 'trailing'>) {
  const interactive = Boolean(onClick) && !disabled
  const detail = [code, subtitle].filter(Boolean).join(' · ')
  return (
    <div data-layout='row' style={{ contentVisibility: 'auto', containIntrinsicSize: 'auto 56px' }}>
      <Card
        className={cn(
          'flex flex-row items-stretch gap-0 overflow-hidden p-0 py-0 transition-colors duration-200',
          interactive && 'hover:border-primary/40',
          className
        )}
        style={{ minHeight: 56 }}
      >
        <div
          data-tile-action=''
          role={onClick ? 'button' : undefined}
          tabIndex={interactive ? 0 : undefined}
          aria-disabled={onClick && disabled ? true : undefined}
          className={cn(
            'focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-3 px-3 py-1.5 outline-none focus-visible:ring-2 focus-visible:ring-inset',
            disabled ? 'cursor-not-allowed opacity-50' : interactive && 'active:bg-accent cursor-pointer'
          )}
          onClick={interactive ? onClick : undefined}
          onKeyDown={
            interactive
              ? (e) => {
                  if (e.target !== e.currentTarget || (e.key !== 'Enter' && e.key !== ' ')) return
                  e.preventDefault()
                  if (!e.repeat) onClick?.()
                }
              : undefined
          }
        >
          {imageUrl ? (
            // Decorative: the title is right next to it.
            <img
              src={imageUrl}
              alt=''
              loading='lazy'
              decoding='async'
              className={cn(
                'bg-muted shrink-0 rounded-md',
                imageFit === 'contain' ? 'object-contain' : 'object-cover'
              )}
              style={{ width: 44, height: 44 }}
            />
          ) : null}
          <div className='flex min-w-0 flex-1 flex-col gap-0.5'>
            <span className='text-card-foreground line-clamp-2 text-sm leading-tight font-medium break-words'>
              {title}
            </span>
            {detail || footer ? (
              // One line: a row is meant to stay short.
              <div className='text-muted-foreground flex min-w-0 items-center gap-2 text-xs'>
                {detail ? <span className='truncate font-mono'>{detail}</span> : null}
                {footer ? <div className='min-w-0 truncate'>{footer}</div> : null}
              </div>
            ) : null}
          </div>
          <div className='flex shrink-0 flex-col items-end gap-0.5 text-end' style={{ maxWidth: '45%' }}>
            <div className='text-sm'>{price}</div>
            {badge}
          </div>
        </div>
        {trailing ? (
          <div
            data-tile-trailing=''
            className='flex shrink-0 items-center gap-1 pe-1.5 [&_a]:min-h-11 [&_a]:min-w-11 [&_button]:min-h-11 [&_button]:min-w-11'
          >
            {trailing}
          </div>
        ) : null}
      </Card>
    </div>
  )
}

/** Resolve media key / absolute URL for till tiles. Empty → no image. */
export function resolveTillImageUrl(
  image: string | null | undefined,
  /** Media root of the host API (keeps the base URL configurable). */
  mediaBase = '/api/media',
): string {
  if (!image) return ''
  if (/^https?:\/\//.test(image) || image.startsWith('/')) return image
  return `${mediaBase.replace(/\/+$/, '')}/${image}`
}
