import { cloneElement, useId, useMemo, type KeyboardEvent, type ReactElement, type ReactNode } from 'react'
import {
  availabilityMessages as availabilityCatalog,
  resolveAvailability,
  type Availability,
  type AvailabilityMessages,
  type OptionPresentation,
  type OptionValueKind,
  type ProductVariant,
} from '@asteby/storefront'
import { SrOnly, VariantOptionState } from '../availability.js'
import { useOptionalStorefront } from '../context.js'
import { useProductOptions, type ProductOptionState, type UseProductOptionsConfig } from '../variants.js'
import { Select } from './select'
import { Swatch } from './swatch'
import { createSwatchResolver, defaultColors, swatchCatalogDictionaries, type SwatchCatalogEntry, type SwatchResolver, type SwatchSpec } from './swatch-colors'
import { variantSelectorMessages, type VariantSelectorMessages } from './variant-selector-messages'

type SelectorProduct = Parameters<typeof useProductOptions>[0]

// ---------------------------------------------------------------------------
// Pure helpers (exported: the tests, and any custom UI, rely on them)
// ---------------------------------------------------------------------------

const optionsOf = (variant: ProductVariant): Record<string, string> => Object.fromEntries(variant.selected_options.map((o) => [o.name, o.value]))

function variantAvailabilityRank(v: ProductVariant): number {
  if (!v.available_for_sale) return 0
  const status = resolveAvailability(v).status
  if (status === 'in_stock' || status === 'low_stock') return 2
  if (status === 'preorder' || status === 'backorder') return 1
  return 0
}

/**
 * The variant that choosing `value` of option `name` lands on. With the rest of the selection intact that is the exact
 * variant; in a sparse matrix (that combination does not exist) it is the closest one: the most options in common with
 * the current selection, in-stock/low-stock first, then preorder/backorder, then catalog order. `null` when no variant
 * has the value at all.
 */
export function pickVariantFor(product: Pick<SelectorProduct, 'variants'>, selected: Record<string, string>, name: string, value: string): ProductVariant | null {
  let best: ProductVariant | null = null
  let bestScore = -1
  let bestRank = -1
  for (const variant of product.variants) {
    if (!variant.selected_options.some((o) => o.name === name && o.value === value)) continue
    const score = variant.selected_options.filter((o) => o.name !== name && selected[o.name] === o.value).length
    const rank = variantAvailabilityRank(variant)
    if (score > bestScore || (score === bestScore && rank > bestRank)) {
      best = variant
      bestScore = score
      bestRank = rank
    }
  }
  return best
}

/** One value, ready to draw: what the swatch is (if anything) and the text, which is always present. */
export type VariantValueView = {
  value: string
  label: string
  kind: OptionValueKind
  spec?: SwatchSpec
  image?: string
  icon?: string
}

export type VariantPresentationConfig = {
  /** Shop swatch catalog (`shop.swatches`). */
  swatches?: readonly SwatchCatalogEntry[] | null
  /** The store's own dictionary (`createSwatchResolver`); used after the catalog. */
  resolver?: SwatchResolver
  /** Product-level swatch attribute (`parseSwatchAttribute`); always wins over dictionaries. */
  attribute?: Map<string, SwatchSpec>
  /** More than this many values -> dropdown (unless they are drawn). Default 12. */
  dropdownThreshold?: number
  /** A label longer than this -> dropdown (unless drawn). Default 24. */
  longLabel?: number
}

export type OptionPresentationPlan = {
  mode: 'chips' | 'dropdown'
  /** Which swatches the chips show. `none` = text only. */
  visual: 'none' | 'any' | 'color' | 'emoji' | 'image'
  values: VariantValueView[]
}

function makeResolve(config: VariantPresentationConfig): (value: string) => SwatchSpec | null {
  const catalog =
    config.swatches && config.swatches.length > 0
      ? (() => {
          const { colors, emojis } = swatchCatalogDictionaries(config.swatches)
          return createSwatchResolver({ colors: [...defaultColors, ...colors], emojis, prefer: 'both' })
        })()
      : null
  const store = config.resolver ?? createSwatchResolver()
  return (value) => catalog?.resolve(value, config.attribute) ?? store.resolve(value, config.attribute)
}

function imageUrl(image: unknown): string | undefined {
  if (typeof image === 'string') return image || undefined
  const url = image && typeof image === 'object' ? (image as { url?: unknown }).url : undefined
  return typeof url === 'string' && url ? url : undefined
}

function sortedValues(option: ProductOptionState): ProductOptionState['values'] {
  if (!option.values.some((v) => v.detail?.position !== undefined)) return option.values
  return option.values
    .map((v, i) => ({ v, i }))
    .sort((a, b) => (a.v.detail?.position ?? a.i) - (b.v.detail?.position ?? b.i) || a.i - b.i)
    .map((x) => x.v)
}

/**
 * How one option is drawn. The group's `presentation` wins; `auto` (or none) decides from the values: anything drawable
 * (color, emoji, image, icon) -> chips with swatch; otherwise more than `dropdownThreshold` values or a long label -> dropdown;
 * otherwise text chips. Per value, `value_details` come first and the catalog / store dictionary fill the gaps (without
 * `value_details` the group only counts as drawn when EVERY value resolves, so "XL" next to "Rojo" never gets a color).
 */
export function planOptionPresentation(option: ProductOptionState, config: VariantPresentationConfig = {}): OptionPresentationPlan {
  const resolve = makeResolve(config)
  const values = sortedValues(option).map((v): VariantValueView => {
    const d = v.detail
    if (d) {
      const label = d.label || v.value
      if (d.kind === 'color' && d.colors?.length) return { value: v.value, label, kind: 'color', spec: { colors: d.colors } }
      if (d.kind === 'emoji' && d.emoji) return { value: v.value, label, kind: 'emoji', spec: { emoji: d.emoji, ...(d.colors?.length ? { colors: d.colors } : {}) } }
      const src = imageUrl(d.image)
      if (d.kind === 'image' && src) return { value: v.value, label, kind: 'image', image: src }
      if (d.kind === 'icon' && d.icon) return { value: v.value, label, kind: 'icon', icon: d.icon }
      return { value: v.value, label, kind: 'text' }
    }
    const spec = resolve(v.value)
    return spec ? { value: v.value, label: v.value, kind: spec.emoji ? 'emoji' : 'color', spec } : { value: v.value, label: v.value, kind: 'text' }
  })
  const drawn = values.filter((v) => v.kind !== 'text').length
  const hasDetails = option.values.some((v) => v.detail)
  const forced: OptionPresentation = option.presentation ?? 'auto'
  if (forced === 'dropdown') return { mode: 'dropdown', visual: 'none', values }
  if (forced === 'text') return { mode: 'chips', visual: 'none', values }
  if (forced === 'chips') return { mode: 'chips', visual: 'any', values }
  if (forced === 'swatch') return { mode: 'chips', visual: 'color', values }
  if (forced === 'emoji') return { mode: 'chips', visual: 'emoji', values }
  if (forced === 'image') return { mode: 'chips', visual: 'image', values }
  if (drawn > 0 && (hasDetails || drawn === values.length)) return { mode: 'chips', visual: 'any', values }
  const threshold = config.dropdownThreshold ?? 12
  const long = config.longLabel ?? 24
  if (values.length > threshold || values.some((v) => v.label.length > long)) return { mode: 'dropdown', visual: 'none', values }
  return { mode: 'chips', visual: 'none', values }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/** What `renderLink` receives for one value (SSR without JS: the store renders its own router `<Link>`). */
export type VariantLinkProps = {
  href: string
  /** Spread these on the element you render (role, aria-checked, tabIndex, className, data-*, onClick). */
  props: Record<string, unknown>
  children: ReactNode
  option: string
  value: string
  variant: ProductVariant
}

export type VariantSelectorUIProps = UseProductOptionsConfig &
  VariantPresentationConfig & {
    product: SelectorProduct
    /** BCP 47; defaults to the provider locale. */
    locale?: string
    messages?: Partial<VariantSelectorMessages>
    /** Overrides for the sold-out / backorder / preorder words (`option.sold_out`...). */
    availabilityMessages?: Partial<AvailabilityMessages>
    /** Draws an icon value (`value_details[].icon`). Without it, an icon value is text only. */
    renderIcon?: (name: string) => ReactNode
    /** Renders a real link (`<Link to={href} {...props}>`) per selectable value so the picker works without JS. Default: buttons. */
    renderLink?: (link: VariantLinkProps) => ReactElement
    /** Where a value links to. Default: the query string of the variant it lands on (`?Color=Rojo&Talla=M`). */
    hrefFor?: (variant: ProductVariant, option: string, value: string) => string
    swatchSize?: number
    swatchShape?: 'circle' | 'square'
    /** `hidden`: the value text is for screen readers only (swatch-only chips); `title` still shows it. Default `visible`. */
    swatchLabels?: 'visible' | 'hidden'
    /** Let a sold-out value be chosen (to show it / offer a restock notice). Default false. Dropdowns always allow it. */
    allowSoldOutSelection?: boolean
    className?: string
  }

function availabilityOf(variant: ProductVariant | null): Availability | null {
  return variant ? (variant.availability ?? resolveAvailability(variant)) : null
}

function statusOf(a: Availability): string {
  return (['in_stock', 'low_stock', 'out_of_stock', 'backorder', 'preorder'] as const).includes(a.status) ? a.status : 'out_of_stock'
}

/**
 * Variant picker with UI, on top of `useProductOptions`. The headless `useProductOptions` / `VariantSelector` are untouched;
 * this one carries the `UI` suffix so both exports coexist. Per option group it draws chips (with a color / emoji / image
 * swatch when the value has one) or a dropdown, from `option.presentation` or automatically (`planOptionPresentation`).
 *
 * Accessibility: chips are a `radiogroup` labelled by the option name; each chip is a `radio` with `aria-checked`, a roving
 * tabindex and arrow / Home / End keys; targets are at least 44px; the value is ALWAYS text (the swatch is `aria-hidden`);
 * a sold-out value is `aria-disabled` and announced "agotado"; backorder / preorder values carry their tag.
 *
 * Sparse matrices: choosing a value whose combination does not exist jumps to the closest variant that does
 * (`pickVariantFor`) instead of leaving nothing selected.
 *
 * Styles: `@asteby/storefront-react/ui.css`, tokens only (--background, --foreground, --tint, --primary, --ring), so light
 * and dark follow the store theme.
 */
export function VariantSelectorUI({
  product,
  locale: localeProp,
  messages: messageOverrides,
  availabilityMessages,
  renderIcon,
  renderLink,
  hrefFor,
  swatchSize = 22,
  swatchShape = 'circle',
  swatchLabels = 'visible',
  allowSoldOutSelection = false,
  className,
  swatches,
  resolver,
  attribute,
  dropdownThreshold,
  longLabel,
  ...config
}: VariantSelectorUIProps) {
  const sf = useOptionalStorefront()
  const locale = localeProp ?? sf?.locale ?? 'es-MX'
  const text = useMemo(() => variantSelectorMessages(locale, messageOverrides), [locale, messageOverrides])
  const state = useProductOptions(product, config)
  const uid = useId()
  const presentation: VariantPresentationConfig = { swatches, resolver, attribute, dropdownThreshold, longLabel }
  const searchKey = String(config.searchParams ?? '')
  const params = useMemo(() => new URLSearchParams(searchKey), [searchKey])

  const groups = state.options
    .map((option, index) => ({ option, index }))
    .sort((a, b) => (a.option.position ?? a.index) - (b.option.position ?? b.index) || a.index - b.index)
    .map((g) => g.option)

  const defaultHref = (variant: ProductVariant): string => {
    const next = new URLSearchParams(params)
    next.delete('variant')
    for (const o of variant.selected_options) next.set(o.name, o.value)
    return `?${next.toString()}`
  }

  const choose = (option: ProductOptionState, value: string) => {
    const exact = option.values.find((v) => v.value === value)?.variant
    const complete = product.options.every((o) => state.selectedOptions[o.name] !== undefined)
    if (exact || !complete) return state.setOption(option.name, value)
    const target = pickVariantFor(product, state.selectedOptions, option.name, value)
    if (target) state.setOptions(optionsOf(target))
  }

  if (groups.length === 0) return null
  return (
    <div data-sf-variant-selector="" className={className}>
      {groups.map((option, g) => {
        const plan = planOptionPresentation(option, presentation)
        const label = option.label ?? option.name
        const base = `${uid}-${g}`
        const items = plan.values.map((view) => {
          const vs = option.values.find((v) => v.value === view.value)
          const target = vs?.variant ?? pickVariantFor(product, state.selectedOptions, option.name, view.value)
          const availability = availabilityOf(target)
          const soldOut = availability != null && statusOf(availability) === 'out_of_stock'
          return { view, selected: vs?.selected === true, target, availability, selectable: target != null && (!soldOut || allowSoldOutSelection) }
        })

        if (plan.mode === 'dropdown') {
          const selected = state.selectedOptions[option.name]
          return (
            <div key={option.name} data-sf-variant-option="" data-option={option.name} data-presentation="dropdown">
              <label htmlFor={`${base}-select`} data-sf-variant-legend="">
                {label}
              </label>
              <div
                onChange={(e) => {
                  const next = (e.target as unknown as HTMLSelectElement).value
                  if (next && next !== selected) choose(option, next)
                }}
              >
                <Select
                  id={`${base}-select`}
                  name={option.name}
                  label={label}
                  {...(selected !== undefined ? { defaultValue: selected } : {})}
                  options={items.map((it) => ({ value: it.view.value, label: dropdownLabel(it.view.label, it.target, it.availability, locale, availabilityMessages, text) }))}
                />
              </div>
            </div>
          )
        }

        const firstSelectable = items.findIndex((it) => it.selectable)
        const checked = items.findIndex((it) => it.selected)
        const tabbable = checked >= 0 && items[checked]?.selectable ? checked : Math.max(0, firstSelectable)
        return (
          <div key={option.name} data-sf-variant-option="" data-option={option.name} data-presentation="chips">
            <span id={`${base}-label`} data-sf-variant-legend="">
              {label}
            </span>
            <div role="radiogroup" aria-labelledby={`${base}-label`} data-sf-variant-group="" onKeyDown={onGroupKeyDown}>
              {items.map((it, i) => {
                const { view } = it
                const swatch = swatchFor(view, plan.visual, swatchSize, swatchShape, renderIcon)
                const hidden = swatchLabels === 'hidden' && swatch != null
                const content = (
                  <>
                    {swatch}
                    <VariantOptionState data-sf-variant-label="" availability={it.availability} locale={locale} messages={availabilityMessages}>
                      {view.label}
                    </VariantOptionState>
                    {it.target == null && <SrOnly> ({text['variants.unavailable']})</SrOnly>}
                  </>
                )
                const props: Record<string, unknown> = {
                  role: 'radio',
                  'aria-checked': it.selected,
                  'aria-disabled': it.selectable ? undefined : true,
                  tabIndex: i === tabbable ? 0 : -1,
                  className: 'variant-chip',
                  'data-sf-variant-value': view.value,
                  'data-selected': it.selected || undefined,
                  'data-kind': swatch ? view.kind : 'text',
                  'data-label': hidden ? 'hidden' : undefined,
                  'data-availability': it.availability ? statusOf(it.availability) : 'unavailable',
                  title: hidden ? view.label : undefined,
                  onClick: (e: { preventDefault: () => void }) => {
                    if (!it.selectable) return e.preventDefault()
                    choose(option, view.value)
                  },
                }
                if (renderLink && it.selectable && it.target) {
                  const href = hrefFor ? hrefFor(it.target, option.name, view.value) : defaultHref(it.target)
                  return cloneElement(renderLink({ href, props, children: content, option: option.name, value: view.value, variant: it.target }), { key: view.value })
                }
                return (
                  <button key={view.value} type="button" {...props}>
                    {content}
                  </button>
                )
              })}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function swatchFor(
  view: VariantValueView,
  visual: OptionPresentationPlan['visual'],
  size: number,
  shape: 'circle' | 'square',
  renderIcon: ((name: string) => ReactNode) | undefined,
): ReactElement | null {
  if (visual === 'none' || view.kind === 'text') return null
  if (visual !== 'any' && visual !== view.kind) return null
  if (view.kind === 'image') return <Swatch kind="image" src={view.image} size={size} shape={shape} />
  if (view.kind === 'icon') return renderIcon && view.icon ? <Swatch kind="icon" icon={renderIcon(view.icon)} size={size} shape={shape} /> : null
  return <Swatch spec={view.spec ?? null} size={size} shape={shape} />
}

/** A native `<option>` is plain text: the state goes in parentheses, from the availability catalog. */
function dropdownLabel(
  label: string,
  target: ProductVariant | null,
  availability: Availability | null,
  locale: string,
  overrides: Partial<AvailabilityMessages> | undefined,
  text: VariantSelectorMessages,
): string {
  if (!target) return `${label} (${text['variants.unavailable']})`
  const status = availability ? statusOf(availability) : 'in_stock'
  const key = status === 'out_of_stock' ? 'option.sold_out' : status === 'backorder' ? 'option.backorder' : status === 'preorder' ? 'option.preorder' : null
  return key ? `${label} (${availabilityCatalog(locale, overrides)[key]})` : label
}

function onGroupKeyDown(e: KeyboardEvent<HTMLElement>) {
  const items = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')]
  const enabled = items.filter((el) => el.getAttribute('aria-disabled') !== 'true')
  const current = (e.target as HTMLElement).closest<HTMLElement>('[role="radio"]')
  if (!current || enabled.length === 0) return
  if (e.key === ' ') {
    // A link does not activate on Space (a button does, natively); this click is the same one a pointer makes.
    e.preventDefault()
    if (current.getAttribute('aria-disabled') !== 'true') current.click()
    return
  }
  const rtl = e.currentTarget.closest('[dir]')?.getAttribute('dir') === 'rtl'
  const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
  const backward = rtl ? 'ArrowRight' : 'ArrowLeft'
  const at = enabled.indexOf(current)
  let next = -1
  if (e.key === forward || e.key === 'ArrowDown') next = at < 0 ? 0 : (at + 1) % enabled.length
  else if (e.key === backward || e.key === 'ArrowUp') next = at < 0 ? enabled.length - 1 : (at - 1 + enabled.length) % enabled.length
  else if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = enabled.length - 1
  if (next < 0) return
  e.preventDefault()
  const el = enabled[next]
  // Radio semantics: moving selects. `click()` runs the same handler (and a link's navigation) as a pointer would.
  el?.focus()
  el?.click()
}
