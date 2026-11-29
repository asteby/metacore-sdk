/**
 * Bloqueo de cobro por destino y moneda (puro). Nada aquí calcula ni convierte importes: OPS calcula precios y totales en la
 * moneda del destino. Solo se compara el código de moneda y el destino que OPS dice haber servido con los del destino de la
 * ruta, para NEGARSE a cobrar con datos de otro destino (OPS puede caer a otro si el pedido no aplica y entregar sus precios y
 * proveedores). La moneda del IMPORTE manda siempre: se formatea con `formatMoney(importe, locale)`, nunca con la del destino.
 */
import type { Cart, PaymentMethod, PaymentMethods } from './types.js'
import type { StorefrontDestination } from './destination.js'

/** Por qué no se puede cobrar en este destino. */
export type PaymentBlock =
  /** OPS respondió por otro destino (`payment-methods` distinto al de la ruta): sus métodos no son de aquí. */
  | 'destination'
  /** Ningún método utilizable: lista vacía o solo proveedores que publican `options: []`. */
  | 'none'
  /** El carrito está en otra moneda que la del destino (se armó con los precios de otro). */
  | 'currency'

/** Moneda del carrito tal como la manda OPS (`currency_code`, o la del total), en mayúsculas. */
export function cartCurrency(cart: Pick<Cart, 'currency_code' | 'cost'> | null | undefined): string | null {
  const code = cart?.currency_code || cart?.cost?.total?.currency_code || null
  return code ? code.toUpperCase() : null
}

/**
 * `true` salvo que carrito y destino declaren monedas DISTINTAS. Si el carrito no trae moneda o el destino no la declara, no se
 * puede juzgar y devuelve `true`.
 */
export function cartMatchesDestination(cart: Pick<Cart, 'currency_code' | 'cost'> | null | undefined, destination: Pick<StorefrontDestination, 'currency'>): boolean {
  const code = cartCurrency(cart)
  return !code || !destination.currency || code === destination.currency.toUpperCase()
}

/**
 * Un método con el que se puede cobrar: los integrados (`builtin`), un proveedor con opciones, o uno sin `options` (servidor
 * anterior al contrato 1.2: se paga por la redirección de siempre). `options: []` = activo pero sin nada que ofrecer.
 */
export function isUsableMethod(method: Pick<PaymentMethod, 'kind' | 'options'>): boolean {
  if (method.kind !== 'provider') return true
  return !Array.isArray(method.options) || method.options.length > 0
}

/** Destino que reporta OPS en `payment-methods` (`destination`, o `market` de servidores anteriores); `null` = no lo dice y no se juzga. */
export function servedDestination(payment: Pick<PaymentMethods, 'market' | 'destination'> | null | undefined): string | null {
  const code = (payment?.destination ?? payment?.market)?.trim().toLowerCase()
  return code || null
}

/**
 * Si se puede cobrar en `destination`. El orden importa: si OPS respondió por otro destino, eso explica también la moneda y los
 * métodos, y es lo que hay que configurar en OPS. `null` = se puede cobrar.
 */
export function paymentBlock(
  payment: Pick<PaymentMethods, 'methods' | 'market' | 'destination'>,
  cart: Pick<Cart, 'currency_code' | 'cost'> | null | undefined,
  destination: Pick<StorefrontDestination, 'code' | 'currency'>,
): PaymentBlock | null {
  const served = servedDestination(payment)
  if (served && served !== destination.code.toLowerCase()) return 'destination'
  if (!(payment.methods ?? []).some(isUsableMethod)) return 'none'
  if (!cartMatchesDestination(cart, destination)) return 'currency'
  return null
}
