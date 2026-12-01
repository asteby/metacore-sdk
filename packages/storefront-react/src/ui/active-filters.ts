/**
 * Active filters of a listing, derived ONLY from the URL (no state): each one carries the link that removes it, so the
 * chips work without JavaScript and the back button behaves. Generic: labels come from the server facets and from what
 * the caller passes; the SDK knows no parameter names beyond the two conventions below (all overridable).
 */
export type ActiveFilter = { key: string; value: string; label: string; removeHref: string }

type FacetLike = { key: string; values: readonly { value: string; label: string }[] }

export type ActiveFiltersOptions = {
  /** Server facets: the label of `f.<key>=<value>` comes from here. */
  facets?: readonly FacetLike[]
  /** Query-string prefix of the facet parameters. Default `f.`. */
  facetPrefix?: string
  /** On/off parameters (`?disponible=1`): shown as a chip with this label while `param` equals `value` (default `1`). */
  flags?: readonly { param: string; value?: string; label: string }[]
  /** Labels for values the facets do not have (e.g. hierarchical tags): `{ 'f.tag': { strength: 'Strength' } }`. */
  valueLabels?: Readonly<Record<string, Readonly<Record<string, string>>>>
  /** Parameters never carried into the removal links (pagination cursor, one-shot markers). */
  drop?: readonly string[]
}

const FACET_PREFIX = 'f.'

function build(pathname: string, params: URLSearchParams, drop: readonly string[], skip: (k: string, v: string) => boolean): string {
  const next = new URLSearchParams()
  for (const [k, v] of params) if (!drop.includes(k) && !skip(k, v)) next.append(k, v)
  const qs = next.toString()
  return `${pathname}${qs ? `?${qs}` : ''}`
}

/** The filters in `search` (a query string, with or without `?`), in URL order. Sorting, search text and paging are not filters. */
export function activeFilters(search: string, pathname: string, options: ActiveFiltersOptions = {}): ActiveFilter[] {
  const { facets, facetPrefix = FACET_PREFIX, flags = [], valueLabels, drop = [] } = options
  const params = new URLSearchParams(search)
  const out: ActiveFilter[] = []
  for (const [k, v] of params) {
    const flag = flags.find((f) => f.param === k && v === (f.value ?? '1'))
    if (flag) {
      out.push({ key: k, value: v, label: flag.label, removeHref: build(pathname, params, drop, (kk) => kk === k) })
    } else if (k.startsWith(facetPrefix) && !flags.some((f) => f.param === k)) {
      const facet = facets?.find((f) => `${facetPrefix}${f.key}` === k)
      const label = valueLabels?.[k]?.[v] ?? facet?.values.find((x) => x.value === v)?.label ?? v
      out.push({ key: k, value: v, label, removeHref: build(pathname, params, drop, (kk, vv) => kk === k && vv === v) })
    }
  }
  return out
}

/** The same listing with every filter removed (sorting, search text and the rest stay). */
export function clearFiltersHref(search: string, pathname: string, options: Pick<ActiveFiltersOptions, 'facetPrefix' | 'flags' | 'drop'> = {}): string {
  const { facetPrefix = FACET_PREFIX, flags = [], drop = [] } = options
  return build(pathname, new URLSearchParams(search), drop, (k, v) => k.startsWith(facetPrefix) || flags.some((f) => f.param === k && v === (f.value ?? '1')))
}
