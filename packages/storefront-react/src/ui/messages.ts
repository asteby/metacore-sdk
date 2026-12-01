/**
 * Texts of the storefront shell and listing primitives (BottomNav, ActiveFilterChips, ResultCount, ListEmptyState, Toast,
 * FavoriteButton, ProductCard). Spanish (es-MX) by default, English with `en*`; every text can be overridden with
 * `messages` (a partial map), so a store never needs its own copy. `{name}` placeholders are filled with `fillMessage`.
 */
const ES = {
  'nav.main': 'Navegación principal',
  'filters.label': 'Filtros activos',
  'filters.remove': 'Quitar filtro: {label}',
  'filters.clear': 'Limpiar todo',
  'results.one': '{count} producto',
  'results.other': '{count} productos',
  'results.range': 'Mostrando {shown} de {total}',
  'empty.title': 'No encontramos resultados',
  'empty.hint': 'Prueba con otros filtros o quita alguno.',
  'empty.action': 'Quitar filtros',
  'toast.region': 'Notificaciones',
  'toast.undo': 'Deshacer',
  'toast.dismiss': 'Cerrar',
  'favorite.add': 'Guardar en favoritos',
  'favorite.remove': 'Quitar de favoritos',
  'favorite.addNamed': 'Guardar {name} en favoritos',
  'favorite.removeNamed': 'Quitar {name} de favoritos',
  'card.chooseOptions': 'Elegir opciones',
  'card.add': 'Agregar',
  'card.soldOut': 'Agotado',
  'card.from': 'Desde',
  'card.moreOptions': '+{count} más',
  'card.options': 'Opciones disponibles',
} as const

export type ShopMessageKey = keyof typeof ES
export type ShopMessages = Record<ShopMessageKey, string>

const EN: ShopMessages = {
  'nav.main': 'Main navigation',
  'filters.label': 'Active filters',
  'filters.remove': 'Remove filter: {label}',
  'filters.clear': 'Clear all',
  'results.one': '{count} product',
  'results.other': '{count} products',
  'results.range': 'Showing {shown} of {total}',
  'empty.title': 'No results found',
  'empty.hint': 'Try other filters or remove one.',
  'empty.action': 'Clear filters',
  'toast.region': 'Notifications',
  'toast.undo': 'Undo',
  'toast.dismiss': 'Close',
  'favorite.add': 'Save to favorites',
  'favorite.remove': 'Remove from favorites',
  'favorite.addNamed': 'Save {name} to favorites',
  'favorite.removeNamed': 'Remove {name} from favorites',
  'card.chooseOptions': 'Choose options',
  'card.add': 'Add to cart',
  'card.soldOut': 'Sold out',
  'card.from': 'From',
  'card.moreOptions': '+{count} more',
  'card.options': 'Available options',
}

export function shopMessages(locale?: string | null, overrides?: Partial<ShopMessages> | null): ShopMessages {
  const base: ShopMessages = (locale ?? 'es').toLowerCase().startsWith('en') ? EN : { ...ES }
  return overrides ? { ...base, ...overrides } : base
}

/** Fills `{name}` placeholders. A placeholder without a value is left as written. */
export function fillMessage(template: string, vars: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))
}

/** Class names joined; `undefined` when all are empty (no `class=""` in the HTML). */
export function cx(...parts: (string | false | null | undefined)[]): string | undefined {
  return parts.filter(Boolean).join(' ') || undefined
}
