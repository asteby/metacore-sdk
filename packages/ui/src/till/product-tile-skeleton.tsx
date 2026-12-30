import { Skeleton } from '@/primitives/skeleton'
import { cn } from '@/lib/utils'
import type { ProductTileLayout } from './product-tile'

export type ProductTileSkeletonGridProps = {
  /** Number of placeholders. With `fill` it is the over-draw (default 40). */
  count?: number
  /** Same value as `ProductTile.imageAspect` so the placeholders match. */
  imageAspect?: string
  /**
   * Fill the whole available area: the grid takes the height of its parent and
   * clips the surplus placeholders, so a tall viewport never shows a short
   * strip of skeletons followed by empty space.
   */
  fill?: boolean
  /** Same value as `ProductTile.layout` (default 'card'). */
  layout?: ProductTileLayout
  className?: string
}

const GRIDS: Record<ProductTileLayout, string> = {
  card: 'grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5',
  compact: 'grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-2',
  row: 'grid grid-cols-1 gap-2',
}

/** Loading placeholders matching the {@link ProductTile} layout and aspect ratio. */
export function ProductTileSkeletonGrid({
  count,
  layout = 'card',
  imageAspect = layout === 'compact' ? '1 / 1' : '4 / 3',
  fill = false,
  className,
}: ProductTileSkeletonGridProps) {
  const total = count ?? (fill ? 40 : 10)
  return (
    <div
      data-fill={fill ? 'true' : undefined}
      className={cn(
        GRIDS[layout],
        fill && 'h-full content-start overflow-hidden',
        className
      )}
    >
      {Array.from({ length: total }).map((_, i) => layout === 'row' ? (
        <div
          key={i}
          className='border-border flex items-center gap-3 rounded-xl border px-3 shadow-sm'
          style={{ minHeight: 56 }}
        >
          <div className='flex min-w-0 flex-1 flex-col gap-1.5'>
            <Skeleton className='h-4 w-3/4' />
            <Skeleton className='h-3 w-1/2' />
          </div>
          <Skeleton className='h-4 w-14 shrink-0' />
        </div>
      ) : (
        <div
          key={i}
          className='border-border flex flex-col gap-0 overflow-hidden rounded-xl border shadow-sm'
        >
          <Skeleton
            style={{ aspectRatio: imageAspect }}
            className='w-full rounded-none'
          />
          <div className={cn('flex flex-col gap-1.5', layout === 'compact' ? 'p-2' : 'p-2.5')}>
            <Skeleton className='h-4 w-3/4' />
            <Skeleton className='h-3 w-1/2' />
          </div>
        </div>
      ))}
    </div>
  )
}
