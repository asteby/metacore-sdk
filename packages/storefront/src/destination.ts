/**
 * Destino de tienda: (organización, sucursal) con país, monedas, idiomas, dominio y prefijo de ruta. Lo resuelve OPS y la tienda
 * solo lo consume por el perfil (`sf.destinations.profile()`); aquí no hay nada por tienda ni por vertical. Todo es puro
 * (sin DOM, sin red, sin cookies) y sirve igual en el servidor, el edge y el navegador.
 *
 * Reglas:
 * - Un dominio por sucursal (`host`) y, opcionalmente, varios destinos en un mismo dominio por prefijo de ruta (`path_prefix`).
 *   La tienda no inventa prefijos: salen del perfil.
 * - Un destino que el perfil no conoce es un ERROR (`unknown_destination`). Jamás cae en silencio a otro.
 * - Precio estricto y sin conversión: los importes los calcula OPS en la moneda del destino.
 * - hreflang solo hacia los alternos que OPS confirma: con catálogos aislados el recurso puede no existir en otro destino.
 *
 * Sustituye al contrato de mercado (`market.ts`, deprecado).
 */
import { StorefrontError, isStorefrontError } from './errors.js'
import { suggestByVisit, type SuggestionReason } from './market.js'

export type StorefrontDestination = {
  /** Id estable del destino en OPS. */
  id: string
  /** Sucursal (tenant) a la que pertenece. */
  branch_id: string
  /** Código corto y único dentro de la organización ("mx", "us"); es lo que viaja en `X-Storefront-Destination`. */
  code: string
  name: string
  /** ISO 3166-1 alfa-2 del país de la sucursal (define monedas e idiomas). */
  country: string
  /** ISO 4217 en que OPS cotiza y cobra. */
  currency: string
  /** BCP 47 que ofrece el destino. */
  locales: string[]
  default_locale: string
  /** Dominio público ("godsnutrition.com", con puerto si no es el estándar). */
  host: string
  /** Prefijo de ruta ("/us") cuando varios destinos comparten dominio; `null` si el destino ocupa el dominio entero. */
  path_prefix: string | null
  is_default: boolean
  /** Países ISO desde los que se SUGIERE este destino (nunca redirige solo). */
  suggest_countries: string[]
  /** Precio estricto: la lista del destino en su moneda, sin conversión implícita. */
  pricing: 'strict'
  /** Capacidades abiertas que OPS declara (`{ invoicing: { ... } }`): la tienda las lee, no las supone. */
  capabilities: Record<string, unknown>
  analytics: { ga4?: string; gtm: string[] }
  theme_revision?: string
  revision: string
}

/** Respuesta de `GET /storefront/destinations`. */
export type StorefrontDestinationProfile = {
  revision: string
  /** Host para el que OPS armó el perfil. */
  host: string
  /** Código (`StorefrontDestination.code`) del destino de las rutas sin prefijo. */
  default_destination: string
  destinations: StorefrontDestination[]
}

export type ResolvedDestination = {
  destination: StorefrontDestination
  /** Ruta ya sin el prefijo del destino; siempre empieza por `/`. */
  path: string
  /** Prefijo que se quitó (`/us`) o `null`. */
  prefix: string | null
}

/** `StorefrontError` que sale de resolver un destino que el perfil no conoce. */
function unknownDestination(message: string): StorefrontError {
  return new StorefrontError({ status: 404, code: 'unknown_destination', message })
}

/** `"/us/"` → `"/us"`; `""`, `"/"` y `null` → `null`. En minúsculas. */
function normalizePrefix(prefix: string | null | undefined): string | null {
  const trimmed = (prefix ?? '').trim().toLowerCase().replace(/^\/+|\/+$/g, '')
  return trimmed ? `/${trimmed}` : null
}

function toUrl(url: string | URL): URL {
  try {
    return new URL(url)
  } catch (cause) {
    throw new TypeError(`Destination: "${String(url)}" is not an absolute URL`, { cause })
  }
}

/**
 * Destino de una URL absoluta. El dominio acota los candidatos; dentro del dominio manda el prefijo de ruta; sin prefijo, el
 * destino sin prefijo del dominio o, si todos llevan prefijo, el `default_destination` del perfil (solo si es de ese dominio).
 * Lanza `StorefrontError` `unknown_destination` si el dominio no está en el perfil o ningún destino corresponde: no hay respaldo.
 */
export function resolveDestinationFromUrl(url: string | URL, profile: StorefrontDestinationProfile): ResolvedDestination {
  const parsed = toUrl(url)
  const host = parsed.host.toLowerCase()
  const candidates = profile.destinations.filter((d) => d.host.trim().toLowerCase() === host)
  if (candidates.length === 0) throw unknownDestination(`No destination serves the host "${host}"`)

  const segments = parsed.pathname.split('/')
  const first = `/${(segments[1] ?? '').toLowerCase()}`
  const byPrefix = candidates.find((d) => normalizePrefix(d.path_prefix) === first)
  if (byPrefix) {
    return { destination: byPrefix, path: `/${segments.slice(2).join('/')}`, prefix: normalizePrefix(byPrefix.path_prefix) }
  }
  const unprefixed = candidates.filter((d) => normalizePrefix(d.path_prefix) === null)
  const fallback = unprefixed.find((d) => d.code === profile.default_destination) ?? unprefixed[0] ?? candidates.find((d) => d.code === profile.default_destination)
  if (!fallback) throw unknownDestination(`No destination of "${host}" matches the path "${parsed.pathname}"`)
  return { destination: fallback, path: parsed.pathname || '/', prefix: null }
}

/**
 * Cómo se llama una página en otro destino (rutas traducidas, catálogos aislados). Recibe la ruta SIN prefijo y devuelve la
 * ruta equivalente (sin prefijo) o `null` si esa página no existe allí. Sin `routeMap` las rutas son iguales en todos.
 */
export type DestinationRouteMap = (path: string, destination: StorefrontDestination) => string | null

/**
 * URL absoluta de la misma página en `dest` (mismo protocolo, query intacta; el hash no viaja). `null` si `routeMap` dice que
 * no existe. Con `profile`, el prefijo que ya traiga `url` se quita antes; sin él, `url` se toma como ruta sin prefijo.
 * La portada de un destino con prefijo es `/<prefijo>`.
 */
export function destinationUrlFor(dest: StorefrontDestination, url: string | URL, routeMap?: DestinationRouteMap, profile?: StorefrontDestinationProfile): string | null {
  const parsed = toUrl(url)
  let path = parsed.pathname || '/'
  if (profile) {
    try {
      path = resolveDestinationFromUrl(parsed, profile).path
    } catch {
      // URL de un dominio ajeno al perfil: se toma tal cual.
    }
  }
  const mapped = routeMap ? routeMap(path, dest) : path
  if (mapped === null) return null
  const tail = mapped === '/' || mapped === '' ? '' : mapped.startsWith('/') ? mapped : `/${mapped}`
  const prefix = normalizePrefix(dest.path_prefix) ?? ''
  const pathname = `${prefix}${tail}` || '/'
  return `${parsed.protocol}//${dest.host}${pathname}${parsed.search}`
}

/** Un alterno que OPS confirma que existe (`destination` = código). `path` = su ruta allí, sin prefijo, si no es la misma. */
export type ConfirmedAlternate = { destination: string; path?: string }

export type Alternate = { hrefLang: string; href: string }

/** Etiqueta hreflang del destino: su idioma por omisión con región (si no la trae, la del país). */
function hreflangOf(dest: StorefrontDestination): string {
  const locale = dest.default_locale.trim().replace(/_/g, '-')
  return locale.includes('-') ? locale : `${locale}-${dest.country.toUpperCase()}`
}

/**
 * `canonical` y `hreflang` de una URL. Solo anuncia los alternos que OPS confirma (`confirmed`): sin confirmación quedan
 * únicamente la propia página y el canonical, porque con catálogos aislados el recurso puede no existir en otro destino.
 * Sirve por prefijo y por dominio por igual. `x-default` apunta al destino por omisión del perfil, si está entre los
 * anunciados. Una etiqueta repetida conserva la primera (la propia página va primero). Un alterno cuyo código el perfil no
 * conoce se ignora. Lanza `unknown_destination` si la URL no es de ningún destino.
 */
export function alternateLinks(profile: StorefrontDestinationProfile, url: string | URL, confirmed: readonly ConfirmedAlternate[] = []): { canonical: string; links: Alternate[] } {
  const parsed = toUrl(url)
  const self = resolveDestinationFromUrl(parsed, profile)
  const canonical = `${parsed.origin}${parsed.pathname}${parsed.search}`

  const entries: { dest: StorefrontDestination; href: string }[] = [{ dest: self.destination, href: canonical }]
  for (const alt of confirmed) {
    const dest = profile.destinations.find((d) => d.code === alt.destination)
    if (!dest || dest.code === self.destination.code) continue
    const override = alt.path
    const href = destinationUrlFor(dest, parsed, override === undefined ? undefined : () => override, profile)
    if (href) entries.push({ dest, href })
  }

  const links: Alternate[] = []
  const seen = new Set<string>()
  for (const { dest, href } of entries) {
    const hrefLang = hreflangOf(dest)
    if (seen.has(hrefLang)) continue
    seen.add(hrefLang)
    links.push({ hrefLang, href })
  }
  const fallback = entries.find((e) => e.dest.code === profile.default_destination)
  if (fallback && links.some((l) => l.href === fallback.href)) links.push({ hrefLang: 'x-default', href: fallback.href })
  return { canonical, links }
}

export type DestinationSuggestion = { destination: StorefrontDestination; reason: SuggestionReason }

/**
 * ¿Sugerir otro destino a esta visita? Misma regla que `suggestMarket` (núcleo compartido): el país del CDN manda, el idioma es
 * pista débil, nunca a rastreadores, respeta `chosen` (código que el comprador eligió) y solo sugiere, nunca redirige. Los
 * países salen de `suggest_countries`. La página equivalente se obtiene con `destinationUrlFor`.
 */
export function suggestDestination({
  headers,
  destinations,
  current,
  chosen,
  trustProxy = true,
}: {
  headers: Headers
  destinations: readonly StorefrontDestination[]
  /** Código del destino de la página. */
  current: string
  chosen?: string | null
  trustProxy?: boolean
}): DestinationSuggestion | null {
  const hit = suggestByVisit({
    headers,
    candidates: destinations.map((destination) => ({ destination, countries: destination.suggest_countries })),
    isCurrent: (c) => c.destination.code === current,
    chosen,
    trustProxy,
  })
  return hit ? { destination: hit.target.destination, reason: hit.reason } : null
}

/** Rechazos tipados que OPS responde por el destino de la petición. */
export type DestinationErrorKind =
  /** `409 cart_market_mismatch`: el carrito es de otro destino o moneda; crea uno nuevo. */
  | 'cart_mismatch'
  /** `422 not_available_in_market`: la variante no tiene precio en el destino. */
  | 'not_available'
  /** `422 address_outside_market`: la dirección de entrega está fuera de los países del destino. */
  | 'address_outside'
  /** `unknown_destination`: el destino no existe (perfil o servidor); no hay respaldo. */
  | 'unknown_destination'

const DESTINATION_ERRORS: Record<string, DestinationErrorKind> = {
  cart_market_mismatch: 'cart_mismatch',
  not_available_in_market: 'not_available',
  address_outside_market: 'address_outside',
  unknown_destination: 'unknown_destination',
}

/** Qué rechazo de destino es `err`, o `null` si no lo es. */
export function destinationErrorKind(err: unknown): DestinationErrorKind | null {
  return isStorefrontError(err) ? (DESTINATION_ERRORS[err.code] ?? null) : null
}

/**
 * Maneja un error de destino por tipo: ejecuta el manejador de su clase y devuelve su resultado. Si `err` no es de destino o
 * no hay manejador para su clase, lo relanza (nunca se traga un error ajeno).
 */
export function matchDestinationError<T>(err: unknown, handlers: Partial<Record<DestinationErrorKind, (error: StorefrontError) => T>>): T {
  const kind = destinationErrorKind(err)
  const handler = kind ? handlers[kind] : undefined
  if (!handler) throw err
  return handler(err as StorefrontError)
}
