/**
 * Lines of an order, as the customer recognises them: picture, name, variant, SKU, quantity and the line total.
 * Headless (`data-sf-order-lines`), built on the shared `ProductPreview`. A line without picture or whose product no
 * longer exists is still a complete row (designed placeholder, "Producto no disponible"), and a malformed line from
 * the server is skipped instead of breaking the page.
 */
import type { Order, OrderLine } from '@asteby/storefront'
import type { ImageLoader } from '../components.js'
import { ProductPreview, ProductThumbStack, type ProductPreviewClassNames, type ProductThumbImage } from '../ui/product-preview.js'
import { fill } from './orders-messages.js'
import { moneyText, str, useAccountText, type AccountTextProps } from './orders-ui.js'

/** The picture of a line when it carries a usable URL. */
export function lineImage(line: Partial<OrderLine> | null | undefined): ProductThumbImage | null {
  const img = line?.image
  if (!img || typeof img !== 'object') return null
  const url = str((img as { url?: unknown }).url)
  if (!url) return null
  const alt = str((img as { alt?: unknown }).alt)
  const w = Number((img as { width?: unknown }).width)
  const h = Number((img as { height?: unknown }).height)
  return { url, alt, ...(Number.isFinite(w) && w > 0 ? { width: w } : {}), ...(Number.isFinite(h) && h > 0 ? { height: h } : {}) }
}

function validLines(order: Pick<Order, 'lines'> | { lines?: unknown }): OrderLine[] {
  return (Array.isArray(order.lines) ? order.lines : []).filter((l): l is OrderLine => !!l && typeof l === 'object')
}

export type OrderLinesClassNames = Partial<Record<'root' | 'list' | 'item' | 'shipsOn' | 'lineShips', string>> & { preview?: ProductPreviewClassNames }

export type OrderLinesProps = AccountTextProps & {
  order: Pick<Order, 'lines'> & Partial<Pick<Order, 'ships_on' | 'shipments'>>
  /** Product page of a line (return `null` for none). */
  lineHref?: (line: OrderLine) => string | null | undefined
  /** Thumb side in px. Default 64. */
  size?: number
  /** Heading of the list for screen readers. */
  label?: string
  /** Image URL builder (e.g. `?w=&fm=webp`); `null` serves the URL as is. Default: the store's. */
  loader?: ImageLoader | null
  classNames?: OrderLinesClassNames
}

export function OrderLines({ order, lineHref, size = 64, label, loader, classNames: cx = {}, ...text }: OrderLinesProps) {
  const { m, t, date, locale } = useAccountText(text)
  const lines = validLines(order)
  if (lines.length === 0) return null
  const hasShipments = Array.isArray(order.shipments) && order.shipments.length > 0
  const orderShipsOn = !hasShipments ? str(order.ships_on) : null
  const orderShipsText = orderShipsOn ? date(orderShipsOn) : null
  return (
    <div className={cx.root} data-sf-order-lines="">
      {orderShipsOn && orderShipsText ? (
        <p role="note" className={cx.shipsOn} data-sf-order-ships-on={orderShipsOn}>
          {t('order.preorderPending', { date: orderShipsText })}
        </p>
      ) : null}
      <ul className={cx.list} aria-label={label ?? m['order.lines']} data-sf-order-lines-list="">
        {lines.map((l, i) => {
          const qty = Number.isFinite(l.quantity) && l.quantity > 0 ? l.quantity : 1
          const unit = moneyText(l.unit, locale)
          const variant = str(l.variant_title)
          const lineShips = str(l.ships_on)
          const lineShipsText = lineShips ? date(lineShips) : null
          return (
            <li key={`${str(l.sku) ?? ''}-${i}`} className={cx.item} data-sf-order-line="">
              <ProductPreview
                image={lineImage(l)}
                name={str(l.title) ?? ''}
                variant={variant && !/^default( title)?$/i.test(variant) ? variant : null}
                sku={str(l.sku)}
                quantity={qty}
                quantityLabel={m['order.line.quantity']}
                unavailableLabel={m['order.line.unavailable']}
                unitPrice={unit ? fill(m['order.line.each'], { price: unit }) : null}
                total={moneyText(l.total, locale)}
                href={lineHref?.(l) ?? null}
                size={size}
                {...(loader !== undefined ? { loader } : {})}
                {...(cx.preview ? { classNames: cx.preview } : {})}
              />
              {lineShips && lineShipsText ? (
                <p className={cx.lineShips} data-sf-order-line-ships={lineShips}>
                  {t('order.line.shipsOn', { date: lineShipsText })}
                </p>
              ) : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}

/** The products of an order as overlapped pictures with "+N": the glance of an order card. */
export function OrderProductsStack({ order, size = 44, max = 4, className, loader, ...text }: AccountTextProps & { order: Pick<Order, 'lines'>; size?: number; max?: number; className?: string; loader?: ImageLoader | null }) {
  const { m } = useAccountText(text)
  const lines = validLines(order)
  if (lines.length === 0) return null
  return (
    <ProductThumbStack
      items={lines.map((l) => ({ image: lineImage(l), name: str(l.title) }))}
      size={size}
      max={max}
      {...(loader !== undefined ? { loader } : {})}
      moreLabel={m['order.productsMore']}
      {...(className ? { className } : {})}
    />
  )
}
