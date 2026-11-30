import { describe, expect, it } from 'vitest'
import type { Image, ProductVariant } from '@asteby/storefront'
import { variantGallery } from './variant-gallery'

const img = (url: string, variant_id?: string | null): Image => ({ url, alt: null, ...(variant_id !== undefined ? { variant_id } : {}) })
const v = (id: string, over: Partial<ProductVariant> = {}) => ({ id, image: null, ...over }) as ProductVariant
const urls = (images: Image[]) => images.map((i) => i.url)

describe('variantGallery', () => {
  const product = { featured_image: img('a'), images: [img('a'), img('b'), img('c', 'v2'), img('d', 'v1')] }

  it('no variant: the product order, untouched', () => {
    expect(variantGallery(product, null)).toBe(product.images)
  })

  it('images tied to other variants are hidden; the variant tied ones lead', () => {
    expect(urls(variantGallery(product, v('v1')))).toEqual(['d', 'a', 'b'])
    expect(urls(variantGallery(product, v('v2')))).toEqual(['c', 'a', 'b'])
  })

  it('variant.image and variant.images come first, deduplicated against the gallery', () => {
    expect(urls(variantGallery(product, v('v3', { image: img('x'), images: [img('y'), img('b')] })))).toEqual(['x', 'y', 'b', 'a'])
  })

  it('a variant with nothing of its own keeps the shared order (the LCP does not change)', () => {
    expect(urls(variantGallery(product, v('v9')))).toEqual(['a', 'b'])
    const plain = { featured_image: img('a'), images: [img('a'), img('b')] }
    expect(variantGallery(plain, v('v9'))[0]!.url).toBe('a')
  })

  it('stableLcp keeps the first product image in position 0', () => {
    expect(urls(variantGallery(product, v('v1'), { stableLcp: true }))).toEqual(['a', 'd', 'b'])
  })

  it('falls back to featured_image when the gallery is empty, and never returns an empty gallery of only foreign images', () => {
    expect(urls(variantGallery({ featured_image: img('f'), images: [] }, v('v1')))).toEqual(['f'])
    expect(urls(variantGallery({ featured_image: null, images: [img('c', 'v2')] }, v('v1')))).toEqual(['c'])
  })
})
