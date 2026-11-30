import { useMemo } from 'react'
import type { Image, Product, ProductVariant } from '@asteby/storefront'

type GalleryProduct = Pick<Product, 'images' | 'featured_image'>

export type VariantGalleryOptions = {
  /**
   * Keep the product's first image (the one the server rendered and preloaded as LCP) in position 0 and put the variant's
   * images right after it. Default `false`: the variant's image leads, like a store that renders the variant on the server.
   */
  stableLcp?: boolean
}

function dedupe(images: Image[]): Image[] {
  const seen = new Set<string>()
  return images.filter((image) => {
    if (seen.has(image.url)) return false
    seen.add(image.url)
    return true
  })
}

/**
 * Gallery for a variant: its own images first (`variant.image`, `variant.images`, gallery images tagged with
 * `variant_id`), then the images shared by the whole product, in their original order. Images tied to OTHER variants are
 * left out. Without a variant, or when nothing is tied to any variant, the product's order is returned untouched (so the
 * LCP image does not change). Pure and deterministic: the server and the first client render agree.
 */
export function variantGallery(product: GalleryProduct, variant: ProductVariant | null | undefined, options: VariantGalleryOptions = {}): Image[] {
  const base = product.images.length > 0 ? product.images : product.featured_image ? [product.featured_image] : []
  if (!variant) return base
  const tied = base.filter((image) => image.variant_id === variant.id)
  const shared = base.filter((image) => image.variant_id == null)
  const own = dedupe([...(variant.image ? [variant.image] : []), ...(variant.images ?? []), ...tied])
  // Nothing about this variant: only hide what belongs to other variants (and never leave the gallery empty).
  if (own.length === 0) return shared.length > 0 ? shared : base
  let result = dedupe([...own, ...shared])
  const lcp = shared[0] ?? base[0]
  if (options.stableLcp && lcp) result = [lcp, ...result.filter((image) => image.url !== lcp.url)]
  return result
}

/** Memoized `variantGallery`: feed it `selectedVariant` from `useProductOptions`; render `images[0]` with `priority`. */
export function useVariantGallery(product: GalleryProduct, variant: ProductVariant | null | undefined, options: VariantGalleryOptions = {}): Image[] {
  const stableLcp = options.stableLcp === true
  return useMemo(() => variantGallery(product, variant, { stableLcp }), [product.images, product.featured_image, variant, stableLcp])
}
