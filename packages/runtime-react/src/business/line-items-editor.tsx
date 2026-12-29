// DocumentLinesGrid — editor único de renglones (UX-2).
// `LineItemsEditor` es el mismo componente: las props nuevas son opcionales.
// Controlado: `value`/`onChange` con `LineItem[]`. Guardar = `serializeLineItems`.
import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronDown, Heading, Minus, Pencil, Plus, StickyNote, Trash2 } from 'lucide-react'
import { Button, Input, ProductThumb } from '@asteby/metacore-ui'
import { useCan } from '../permissions-context'
import { useFormatter } from './format'
import {
    addProductLine,
    applyCatalogPending,
    applyProductToLine,
    refreshLineFromProduct,
    lineGridKeyCommand,
    type DocumentLinesMode,
    type PriceSource,
} from './document-lines'
import {
    computeLine,
    computeTotals,
    makeLine,
    validateLineItems,
    type LineItem,
    type LineItemsPolicy,
    type LineItemsValidation,
} from './line-items'
import { DecimalInput } from './decimal-input'
import { LineProductCell } from './line-product-cell'
import { LINE_CARDS_QUERY, useMediaQuery } from './use-media-query'
import {
    type ProductQuery,
    type ProductResult,
    type ProductVariant,
} from './product-search'

export type LineItemsColumn = 'discount' | 'tax' | 'technician' | 'lot' | 'dot' | 'unit'

export interface DocumentLinesGridProps {
    value: LineItem[]
    /** Se emite con cada cambio; las líneas siempre traen `key`. */
    onChange: (lines: LineItem[]) => void
    /** Columnas opcionales visibles. Default: `['discount']`. */
    columns?: LineItemsColumn[]
    policy?: LineItemsPolicy
    /** Errores externos del servidor `"<índice>.<campo>"` (de `mapApiError().fields`). */
    serverErrors?: Record<string, string>
    /** Se emite tras cada cambio con el resultado de validar (para bloquear «Guardar»). */
    onValidate?: (v: LineItemsValidation) => void
    /** Slot legado: abre el ProductPicker. Con `search`, el buscador va en la fila. */
    onRequestProduct?: () => void
    /**
     * Búsqueda en la fila (mismo contrato que ProductPicker). Al elegir, el renglón
     * se llena aquí; un segundo clic del mismo producto suma cantidad.
     */
    search?: (query: Exclude<ProductQuery, { kind: 'empty' }>, signal: AbortSignal) => Promise<ProductResult[]>
    /** `sale` usa el precio de lista; `cost` el costo de catálogo (compras). Default `sale`. */
    priceSource?: PriceSource
    /** `from_source` oculta alta/borrado y permite cantidad 0 hasta `max_quantity`. */
    mode?: DocumentLinesMode
    /** Cómo se captura el descuento. Default `percent` (el comportamiento anterior). */
    discountMode?: 'percent' | 'amount' | 'both'
    /** − / cantidad / +. Default: activo cuando hay `search`. */
    quantityStepper?: boolean
    /** Un segundo clic incrementa la cantidad del mismo producto. Default true. */
    mergeSameProduct?: boolean
    warehouseId?: string
    /** Permite secciones y notas (Odoo-style). Default true. */
    allowSections?: boolean
    readOnly?: boolean
    /** Permiso requerido para editar (default: sin gate). Sin él → solo lectura. */
    editPermission?: string
    /** Moneda ISO (default: la de la org). */
    currency?: string
    /**
     * Pinta el bloque de totales bajo la tabla. Default true; un contenedor que
     * ya muestra sus propios totales (DocumentEditor) lo apaga.
     */
    showTotals?: boolean
    /**
     * Alta del producto desde la celda («+» y «Crear producto «texto»»). Resuelve
     * con el producto guardado (o nada si se canceló): el renglón se llena con
     * el mismo mapeo que al elegir uno existente.
     */
    onCreateProduct?: (query: string) => Promise<ProductResult | null | undefined>
    /**
     * Edición del producto del renglón (lápiz en la celda). Resuelve con el
     * producto ya guardado: el renglón se actualiza salvo los campos que el
     * usuario sobrescribió (ver `refreshLineFromProduct`).
     */
    onEditProduct?: (line: LineItem) => Promise<ProductResult | null | undefined>
    /** Nombre del modelo de catálogo para «Crear …» / «Editar …» (default «producto»). */
    productLabel?: string
    /**
     * Etiqueta visible de la unidad (`unit` → «pza»). Si devuelve vacío, la
     * unidad no se muestra bajo el SKU (nunca la clave cruda). Sin esta prop se
     * muestra el valor tal cual.
     */
    unitLabel?: (unit: string) => string | undefined
}

/** @deprecated Usa `DocumentLinesGridProps`. Es el mismo contrato. */
export type LineItemsEditorProps = DocumentLinesGridProps

export function DocumentLinesGrid({
    value,
    onChange,
    columns = ['discount'],
    policy,
    serverErrors,
    onValidate,
    onRequestProduct,
    search,
    priceSource = 'sale',
    mode = 'free',
    discountMode = 'percent',
    quantityStepper,
    mergeSameProduct = true,
    warehouseId,
    allowSections = true,
    readOnly = false,
    editPermission,
    currency,
    showTotals = true,
    onCreateProduct,
    onEditProduct,
    productLabel,
    unitLabel,
}: DocumentLinesGridProps) {
    const { t } = useTranslation()
    const can = useCan()
    const fmt = useFormatter({ currency })
    const locked = readOnly || (editPermission ? !can(editPermission) : false)
    const fromSource = mode === 'from_source'
    const effectivePolicy = useMemo<LineItemsPolicy>(
        () => (fromSource ? { ...policy, allowZeroQuantity: policy?.allowZeroQuantity ?? true } : (policy ?? {})),
        [policy, fromSource],
    )
    const view = useMemo(
        () =>
            discountMode === 'amount'
                ? value.map((l) => (l.kind === 'item' ? { ...l, discount_kind: 'amount' as const } : l))
                : value,
        [value, discountMode],
    )
    const validation = useMemo(() => validateLineItems(view, effectivePolicy), [view, effectivePolicy])
    const totals = useMemo(() => computeTotals(view), [view])
    const errors = { ...validation.errors, ...serverErrors }
    const show = (c: LineItemsColumn) => columns.includes(c)
    const stepper = quantityStepper ?? !!search
    const canAdd = !locked && !fromSource
    const cards = useMediaQuery(LINE_CARDS_QUERY)
    const [undo, setUndo] = useState<LineItem[] | null>(null)

    // Crear/editar desde la celda resuelven DESPUÉS de un modal: se trabaja
    // sobre los renglones de ese momento (no los del render que abrió el modal).
    const latest = useRef(value)
    latest.current = value
    const entity = productLabel ?? t('lineItems.productEntity', { defaultValue: 'producto' })

    const emit = (next: LineItem[]) => {
        onChange(next)
        const priced = discountMode === 'amount' ? next.map((l) => (l.kind === 'item' ? { ...l, discount_kind: 'amount' as const } : l)) : next
        onValidate?.(validateLineItems(priced, effectivePolicy))
    }
    const patch = (idx: number, p: Partial<LineItem>) => {
        if (discountMode === 'amount') p = { ...p, discount_kind: 'amount' }
        emit(value.map((l, i) => (i === idx ? withoutAnsweredPending({ ...l, ...p }, p) : l)))
    }
    const remove = (idx: number) => {
        setUndo(value)
        emit(value.filter((_, i) => i !== idx))
    }

    const cell = (i: number, field: keyof LineItem) => errors[`${i}.${field}`]
    const warn = (i: number, field: string) => validation.warnings[`${i}.${field}`]

    // Foco tras elegir: Enter en el buscador pasa a «Cant.» del renglón que
    // recibió el producto (nuevo o sumado), como un editor de facturas pro.
    const rootRef = useRef<HTMLDivElement>(null)
    const [focusQty, setFocusQty] = useState<string | null>(null)
    useEffect(() => {
        if (!focusQty) return
        // En tarjetas no se roba el foco: abriría el teclado tras cada producto.
        const el = cards ? null : rootRef.current?.querySelector<HTMLInputElement>(`[data-line-key="${focusQty}"] [data-cell="quantity"]`)
        if (el) {
            el.focus()
            el.select?.()
        }
        setFocusQty(null)
    }, [focusQty, value, cards])

    const blankLine = () => makeLine(discountMode === 'amount' ? { discount_kind: 'amount' } : {})

    /** Renglón vacío del final: el producto entra como renglón nuevo (o suma al mismo). */
    const pickProduct = (product: ProductResult, variant?: ProductVariant, base: LineItem[] = value) => {
        const next = addProductLine(base, product, variant, { priceSource, warehouseId, mergeSameProduct })
        emit(next)
        const id = variant?.id ?? product.id
        const target = next.find((l) => l.kind === 'item' && l.product_id === id && !base.includes(l)) ?? next[next.length - 1]
        if (target) setFocusQty(target.key)
    }

    /** Renglón libre existente: el producto elegido en su celda llena ESE renglón. */
    const fillLine = (idx: number, product: ProductResult, variant?: ProductVariant, base: LineItem[] = value) => {
        const cur = base[idx]
        if (!cur) return
        const filled = applyProductToLine(cur, product, variant, { priceSource, warehouseId })
        emit(base.map((l, i) => (i === idx ? (discountMode === 'amount' ? { ...filled, discount_kind: 'amount' as const } : filled) : l)))
        setFocusQty(cur.key)
    }

    /**
     * «Crear producto «texto»» / «+»: el alta del modelo de catálogo; al
     * guardarse, el producto nuevo entra en ESE renglón (o en uno nuevo desde
     * el renglón del final) y lo llena igual que al elegir uno existente.
     */
    const createProduct = onCreateProduct
        ? async (query: string, lineKey?: string) => {
              const product = await onCreateProduct(query)
              if (!product) return
              const base = latest.current
              const idx = lineKey ? base.findIndex((l) => l.key === lineKey) : -1
              if (idx >= 0 && !base[idx].product_id) fillLine(idx, product, undefined, base)
              else pickProduct(product, undefined, base)
          }
        : undefined

    /**
     * Lápiz: edita el producto del renglón; al guardar, el renglón toma los
     * valores nuevos salvo lo que el usuario sobrescribió (queda el aviso).
     */
    const editProduct = onEditProduct
        ? async (line: LineItem) => {
              const product = await onEditProduct(line)
              if (!product) return
              const base = latest.current
              emit(base.map((l) => (l.key === line.key ? refreshLineFromProduct(l, product, { priceSource, warehouseId }) : l)))
          }
        : undefined

    const unitText = (u?: string) => (!u ? undefined : unitLabel ? unitLabel(u) || undefined : u)

    /** Texto escrito en el renglón vacío sin elegir producto → renglón libre con esa descripción. */
    const addFreeFromDraft = (description: string) => {
        const line = { ...blankLine(), description }
        emit([...value, line])
        setFocusQty(line.key)
    }

    // Ancho mínimo = columnas fijas + un mínimo legible para «Descripción».
    const minWidth =
        260 +
        (stepper ? 144 : 96) +
        112 +
        112 +
        40 +
        (show('discount') ? (discountMode === 'both' ? 128 : 96) : 0) +
        (show('tax') ? 64 : 0) +
        (show('unit') ? 80 : 0) +
        (show('technician') ? 128 : 0) +
        (show('lot') ? 112 : 0) +
        (show('dot') ? 96 : 0)
    const colCount = 1 + (['unit', 'discount', 'tax', 'technician', 'lot', 'dot'] as LineItemsColumn[]).filter(show).length + 4

    const descKeys = (e: KeyboardEvent<HTMLInputElement>, i: number, l: LineItem) => {
        const cmd = lineGridKeyCommand(e.key, {
            cellEmpty: !l.description.trim() && !l.product_id,
            mode,
        })
        if (cmd === 'delete') {
            e.preventDefault()
            remove(i)
        } else if (cmd === 'add') {
            e.preventDefault()
            emit([...value, blankLine()])
        }
    }

    const addClass = cards ? 'h-11' : undefined
    const emptyText = t('lineItems.empty', { defaultValue: 'Aún no hay renglones. Agrega un producto o un renglón libre.' })
    /** Buscador del final (fila de la tabla) o de arriba (tarjetas). */
    const draft: ProductSearchRowProps | undefined = search && {
        search,
        warehouseId,
        currency,
        onPick: (p: ProductResult, v?: ProductVariant) => pickProduct(p, v),
        onFree: addFreeFromDraft,
        onAddBlank: () => emit([...value, blankLine()]),
        onCreate: createProduct ? (q: string) => void createProduct(q) : undefined,
        entityLabel: entity,
    }
    const totalRows: Array<{ label: string; value: string; slot?: string; strong?: boolean }> = [
        { label: t('lineItems.subtotal', { defaultValue: 'Subtotal' }), value: fmt.money(totals.subtotal) },
        ...(totals.discount > 0 ? [{ label: t('lineItems.discountTotal', { defaultValue: 'Descuento' }), value: `-${fmt.money(totals.discount)}` }] : []),
        ...(totals.tax > 0 ? [{ label: t('lineItems.taxTotal', { defaultValue: 'Impuestos' }), value: fmt.money(totals.tax), slot: 'tax-total' }] : []),
        { label: t('lineItems.total', { defaultValue: 'Total' }), value: fmt.money(totals.total), slot: 'grand-total', strong: true },
    ]
    /** Le falta algo obligatorio (o es libre y sin precio): su tarjeta nace abierta. */
    const needsCapture = (l: LineItem, i: number) =>
        Object.keys(errors).some((k) => k.startsWith(`${i}.`) && errors[k]) || (!fromSource && !l.product_id && !l.unit_price)

    const labels: Record<LineItemsColumn | 'description' | 'quantity' | 'unit_price', string> = {
        description: t('lineItems.description', { defaultValue: 'Descripción' }),
        quantity: t('lineItems.quantity', { defaultValue: 'Cant.' }),
        unit_price:
            priceSource === 'cost'
                ? t('lineItems.unitCost', { defaultValue: 'Costo unitario' })
                : t('lineItems.unitPrice', { defaultValue: 'Precio' }),
        discount:
            discountMode === 'amount'
                ? t('lineItems.discountAmount', { defaultValue: 'Desc.' })
                : t('lineItems.discount', { defaultValue: 'Desc. %' }),
        tax: t('lineItems.tax', { defaultValue: 'IVA %' }),
        unit: t('lineItems.unit', { defaultValue: 'Unidad' }),
        technician: t('lineItems.technician', { defaultValue: 'Técnico' }),
        lot: t('lineItems.lot', { defaultValue: 'Lote' }),
        dot: 'DOT',
    }

    const removeButton = (i: number, card = false) => {
        const size = card ? CARD_SIZE : TABLE_SIZE
        return (
            <Button type="button" size="icon" variant="ghost" className={size.remove} onClick={() => remove(i)} aria-label={t('common.delete', { defaultValue: 'Eliminar' })}>
                <Trash2 className="size-4" />
            </Button>
        )
    }

    /** Aviso «cambió en el catálogo — aplicar» del renglón. */
    const catalogNotice = (l: LineItem) =>
        l.catalog_pending && !locked && (
            <p className="mt-0.5 text-xs text-muted-foreground" data-slot="catalog-pending" role="status">
                {l.catalog_pending.unit_price != null
                    ? t('lineItems.catalogPriceChanged', {
                          defaultValue: 'Precio de catálogo cambió a {{price}}',
                          price: fmt.money(l.catalog_pending.unit_price),
                      })
                    : t('lineItems.catalogChanged', { defaultValue: 'El producto cambió en el catálogo' })}
                {' — '}
                <button
                    type="button"
                    className={(cards ? 'min-h-11 px-2 underline ' : '') + 'font-medium text-foreground underline-offset-2 hover:underline focus-visible:underline focus-visible:outline-none'}
                    onClick={() => emit(latest.current.map((x) => (x.key === l.key ? applyCatalogPending(x) : x)))}
                >
                    {t('lineItems.catalogApply', { defaultValue: 'aplicar' })}
                </button>
            </p>
        )

    /** Sección o nota: su texto y borrar. */
    const textLine = (l: LineItem, i: number, card = false) => {
        const size = card ? CARD_SIZE : TABLE_SIZE
        return (
            <>
                <div className="flex items-center gap-2">
                    <Input
                        value={l.description}
                        disabled={locked}
                        aria-invalid={!!cell(i, 'description')}
                        placeholder={l.kind === 'section' ? t('lineItems.sectionPlaceholder', { defaultValue: 'Sección' }) : t('lineItems.notePlaceholder', { defaultValue: 'Nota' })}
                        className={size.input + ' ' + (l.kind === 'section' ? 'font-semibold' : 'italic')}
                        onChange={(e) => patch(i, { description: e.target.value })}
                        onKeyDown={(e) => {
                            const cmd = lineGridKeyCommand(e.key, { cellEmpty: !l.description.trim(), mode })
                            if (cmd === 'delete') {
                                e.preventDefault()
                                remove(i)
                            }
                        }}
                    />
                    {canAdd && removeButton(i, card)}
                </div>
                {cell(i, 'description') && <p className="mt-1 text-xs text-destructive">{cell(i, 'description')}</p>}
            </>
        )
    }

    /**
     * Editores de un renglón. La tabla y las tarjetas pintan ESTOS: mismos
     * cambios, validación y bloqueos; solo cambia el tamaño de los controles.
     */
    const editors = (l: LineItem, i: number, card = false): Record<LineItemsColumn | 'description' | 'quantity' | 'unit_price', ReactNode> => {
        const size = card ? CARD_SIZE : TABLE_SIZE
        const kind = (view[i] ?? l).discount_kind ?? 'percent'
        const qtyMax = l.max_quantity
        return {
            description: (
                <>
                    {search && canAdd && !l.product_id ? (
                        <LineProductCell
                            search={search}
                            text={l.description}
                            onTextChange={(text) => patch(i, { description: text })}
                            onPick={(p, v) => fillLine(i, p, v)}
                            onKeyDownClosed={(e) => descKeys(e, i, l)}
                            warehouseId={warehouseId}
                            currency={currency}
                            ariaLabel={labels.description}
                            invalid={!!cell(i, 'description')}
                            dataCell="description"
                            className={card ? 'h-11' : undefined}
                            onCreate={createProduct ? (q) => void createProduct(q, l.key) : undefined}
                            entityLabel={entity}
                        />
                    ) : (
                        <div className="flex items-start gap-2">
                            {l.product_id && !card ? <ProductThumb src={l.image} name={l.description} size="sm" decorative /> : null}
                            <div className="relative min-w-0 flex-1" data-slot="line-description">
                                <Input
                                    value={l.description}
                                    disabled={locked}
                                    className={size.input + (editProduct && l.product_id && !locked ? size.editPad : '')}
                                    data-cell="description"
                                    aria-label={labels.description}
                                    aria-invalid={!!cell(i, 'description')}
                                    onChange={(e) => patch(i, { description: e.target.value })}
                                    onKeyDown={(e) => descKeys(e, i, l)}
                                />
                                {editProduct && l.product_id && !locked && (
                                    <Button
                                        type="button"
                                        size="icon"
                                        variant="ghost"
                                        className={size.edit}
                                        data-slot="line-edit-product"
                                        aria-label={t('lineItems.editProduct', { defaultValue: 'Editar {{entity}}', entity })}
                                        title={t('lineItems.editProduct', { defaultValue: 'Editar {{entity}}', entity })}
                                        onClick={() => void editProduct(l)}
                                    >
                                        <Pencil className="size-3.5" />
                                    </Button>
                                )}
                            </div>
                        </div>
                    )}
                    {(l.sku || unitText(l.unit)) && (
                        <p className="mt-0.5 text-xs text-muted-foreground">{[l.sku, !show('unit') ? unitText(l.unit) : ''].filter(Boolean).join(' · ')}</p>
                    )}
                    {cell(i, 'description') && <p className="mt-0.5 text-xs text-destructive">{cell(i, 'description')}</p>}
                </>
            ),
            quantity: (
                <>
                    {stepper || card ? (
                        <div className="flex items-center justify-end gap-1">
                            <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className={size.step}
                                disabled={locked || toNum(l.quantity) <= (fromSource ? 0 : 1)}
                                aria-label={t('lineItems.decreaseQty', { defaultValue: 'Disminuir cantidad' })}
                                onClick={() => patch(i, { quantity: Math.max(fromSource ? 0 : 1, toNum(l.quantity) - 1) })}
                            >
                                <Minus className="size-3" />
                            </Button>
                            <DecimalInput
                                className={size.qty}
                                data-cell="quantity"
                                value={l.quantity}
                                disabled={locked}
                                aria-label={labels.quantity}
                                aria-invalid={!!cell(i, 'quantity')}
                                clamp={(q) => {
                                    if (qtyMax != null && q > qtyMax) return qtyMax
                                    return q < 0 && !effectivePolicy.allowNegative ? 0 : q
                                }}
                                onValueChange={(quantity) => patch(i, { quantity })}
                            />
                            <Button
                                type="button"
                                size="icon"
                                variant="outline"
                                className={size.step}
                                disabled={locked || (qtyMax != null && toNum(l.quantity) >= qtyMax)}
                                aria-label={t('lineItems.increaseQty', { defaultValue: 'Aumentar cantidad' })}
                                onClick={() => {
                                    const next = toNum(l.quantity) + 1
                                    patch(i, { quantity: qtyMax != null ? Math.min(next, qtyMax) : next })
                                }}
                            >
                                <Plus className="size-3" />
                            </Button>
                        </div>
                    ) : (
                        <DecimalInput
                            className={size.num}
                            data-cell="quantity"
                            value={l.quantity}
                            disabled={locked}
                            aria-label={labels.quantity}
                            aria-invalid={!!cell(i, 'quantity')}
                            onValueChange={(quantity) => patch(i, { quantity })}
                        />
                    )}
                    {cell(i, 'quantity') && <p className="mt-0.5 text-xs text-destructive">{cell(i, 'quantity')}</p>}
                    {!cell(i, 'quantity') && warn(i, 'quantity') && <p className="mt-0.5 text-xs text-muted-foreground">{warn(i, 'quantity')}</p>}
                </>
            ),
            unit_price: (
                <>
                    <DecimalInput
                        className={size.num}
                        value={l.unit_price}
                        disabled={locked}
                        aria-label={labels.unit_price}
                        aria-invalid={!!cell(i, 'unit_price')}
                        onValueChange={(unit_price) => patch(i, { unit_price })}
                    />
                    {l.catalog_price != null && (
                        <p className="mt-0.5 truncate whitespace-nowrap text-right text-xs text-muted-foreground">
                            {t('lineItems.catalogPrice', { defaultValue: 'Catálogo' })} {fmt.money(l.catalog_price)}
                        </p>
                    )}
                    {cell(i, 'unit_price') && <p className="mt-0.5 text-xs text-destructive">{cell(i, 'unit_price')}</p>}
                    {!cell(i, 'unit_price') && warn(i, 'unit_price') && <p className="mt-0.5 text-xs text-muted-foreground">{warn(i, 'unit_price')}</p>}
                </>
            ),
            discount: (
                <>
                    <div className="flex items-center gap-1">
                        {discountMode === 'both' && (
                            <Button
                                type="button"
                                size="sm"
                                variant="ghost"
                                className={size.kind}
                                aria-label={t('lineItems.discountKind', { defaultValue: 'Tipo de descuento' })}
                                onClick={() => patch(i, { discount_kind: kind === 'amount' ? 'percent' : 'amount', discount: 0 })}
                            >
                                {kind === 'amount' ? '$' : '%'}
                            </Button>
                        )}
                        <DecimalInput
                            aria-label={labels.discount}
                            className={size.num}
                            value={l.discount}
                            disabled={locked}
                            aria-invalid={!!cell(i, 'discount')}
                            onValueChange={(discount) => patch(i, { discount, discount_kind: kind })}
                        />
                    </div>
                    {cell(i, 'discount') && <p className="mt-0.5 text-xs text-destructive">{cell(i, 'discount')}</p>}
                </>
            ),
            tax: (
                <DecimalInput
                    aria-label={labels.tax}
                    className={size.num}
                    value={Math.round(l.tax_rate * 10000) / 100}
                    disabled={locked}
                    onValueChange={(pct) => patch(i, { tax_rate: pct / 100 })}
                />
            ),
            unit: (
                <Input className={size.input} value={l.unit ?? ''} disabled={locked} aria-label={labels.unit} onChange={(e) => patch(i, { unit: e.target.value })} />
            ),
            technician: (
                <Input className={size.input} value={l.technician_id ?? ''} disabled={locked} aria-label={labels.technician} onChange={(e) => patch(i, { technician_id: e.target.value })} />
            ),
            lot: (
                <Input className={size.input} value={l.lot ?? ''} disabled={locked} aria-label={labels.lot} onChange={(e) => patch(i, { lot: e.target.value })} />
            ),
            dot: (
                <Input className={size.input} value={l.dot ?? ''} disabled={locked} aria-label={labels.dot} onChange={(e) => patch(i, { dot: e.target.value })} />
            ),
        }
    }

    return (
        <div ref={rootRef} data-slot="line-items-editor" data-component="DocumentLinesGrid" data-mode={mode} className="space-y-2">
            {cards ? (
                <div className="space-y-2 [&_[data-slot=record-picker-action]]:size-11">
                    {canAdd && draft && <ProductSearchRow {...draft} className="h-11 bg-transparent" />}
                    {value.length === 0 && !search && (
                        <p className="rounded-lg border px-3 py-6 text-center text-sm text-muted-foreground">{emptyText}</p>
                    )}
                    <ul className="space-y-2" data-slot="line-cards">
                        {value.map((l, i) =>
                            l.kind !== 'item' ? (
                                <li key={l.key} className="group rounded-lg border bg-muted/30 p-2" data-line-key={l.key}>{textLine(l, i, true)}</li>
                            ) : (
                                <LineCard
                                    key={l.key}
                                    lineKey={l.key}
                                    startOpen={needsCapture(l, i)}
                                    thumb={l.product_id ? <ProductThumb src={l.image} name={l.description} size="sm" decorative /> : null}
                                    name={l.description}
                                    detail={[`${l.quantity} × ${fmt.money(l.unit_price)}`, l.sku].filter(Boolean).join(' · ')}
                                    amount={fmt.money(computeLine(view[i] ?? l).net)}
                                    // Plegada, lo que falla en un campo escondido se sigue leyendo.
                                    issues={Object.entries(errors)
                                        .filter(([k, msg]) => msg && k.startsWith(`${i}.`) && k !== `${i}.quantity`)
                                        .map(([, msg]) => msg)}
                                    warning={warn(i, 'unit_price')}
                                    notice={catalogNotice(l)}
                                    cells={editors(l, i, true)}
                                    fields={CARD_FIELDS.filter((c) => c === 'unit_price' || show(c)).map((c) => ({
                                        key: c,
                                        label: labels[c],
                                        // Precio y descuento ya pintan su error junto al editor.
                                        error: c === 'unit_price' || c === 'discount' ? undefined : (errors[`${i}.${CARD_ERROR_FIELD[c] ?? c}`] as string | undefined),
                                    }))}
                                    remove={canAdd ? removeButton(i, true) : null}
                                />
                            ),
                        )}
                    </ul>
                    {showTotals && (
                        <dl className="space-y-1 rounded-lg border bg-muted/20 px-3 py-2 text-sm tabular-nums" data-slot="line-totals">
                            {totalRows.map((r) => (
                                <div key={r.label} className={'flex items-baseline justify-between gap-4 ' + (r.strong ? 'font-semibold' : 'text-muted-foreground')}>
                                    <dt>{r.label}</dt>
                                    <dd className={'text-foreground ' + (r.strong ? 'text-base' : '')} data-slot={r.slot}>{r.value}</dd>
                                </div>
                            ))}
                        </dl>
                    )}
                </div>
            ) : (
                <div className="overflow-x-auto rounded-lg border bg-card/40">
                    {/* table-fixed: «Descripción» se queda con el ancho libre y las
                        numéricas con el suyo; en pantallas angostas la tabla
                        conserva un mínimo y desplaza en horizontal. */}
                    <table className="w-full table-fixed border-collapse text-sm" style={{ minWidth }}>
                        <thead className="border-b bg-muted/40 text-left text-xs font-medium text-muted-foreground">
                            <tr>
                                <th className="px-3 py-2 font-medium">{labels.description}</th>
                                {show('unit') && <th className="w-20 px-3 py-2 font-medium">{labels.unit}</th>}
                                <th className={(stepper ? 'w-36' : 'w-24') + ' px-3 py-2 text-right font-medium'}>{labels.quantity}</th>
                                <th className="w-28 px-3 py-2 text-right font-medium">
                                    {labels.unit_price}
                                </th>
                                {show('discount') && (
                                    <th className={(discountMode === 'both' ? 'w-32' : 'w-24') + ' px-3 py-2 text-right font-medium'}>
                                        {labels.discount}
                                    </th>
                                )}
                                {show('tax') && <th className="w-16 px-3 py-2 text-right font-medium">{labels.tax}</th>}
                                {show('technician') && <th className="w-32 px-3 py-2 font-medium">{labels.technician}</th>}
                                {show('lot') && <th className="w-28 px-3 py-2 font-medium">{labels.lot}</th>}
                                {show('dot') && <th className="w-24 px-3 py-2 font-medium">DOT</th>}
                                <th className="w-28 px-3 py-2 text-right font-medium">{t('lineItems.amount', { defaultValue: 'Importe' })}</th>
                                <th className="w-10"><span className="sr-only">{t('common.actions', { defaultValue: 'Acciones' })}</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            {value.map((l, i) => {
                                if (l.kind !== 'item') {
                                    return (
                                        <tr key={l.key} className="group border-t bg-muted/30" data-line-key={l.key}>
                                            <td colSpan={99} className={CELL}>{textLine(l, i)}</td>
                                        </tr>
                                    )
                                }
                                const cells = editors(l, i)
                                return (
                                    <tr key={l.key} className="group border-t align-top transition-colors hover:bg-muted/30 focus-within:bg-muted/20" data-line-key={l.key}>
                                        <td className={CELL}>
                                            {cells.description}
                                            {catalogNotice(l)}
                                        </td>
                                        {show('unit') && <td className={CELL}>{cells.unit}</td>}
                                        <td className={CELL}>{cells.quantity}</td>
                                        <td className={CELL}>{cells.unit_price}</td>
                                        {show('discount') && <td className={CELL}>{cells.discount}</td>}
                                        {show('tax') && <td className={CELL}>{cells.tax}</td>}
                                        {show('technician') && <td className={CELL}>{cells.technician}</td>}
                                        {show('lot') && <td className={CELL}>{cells.lot}</td>}
                                        {show('dot') && <td className={CELL}>{cells.dot}</td>}
                                        <td className="px-3 py-1.5 text-right align-top font-medium tabular-nums" data-slot="line-amount">
                                            <span className="inline-flex h-8 items-center">{fmt.money(computeLine(view[i] ?? l).net)}</span>
                                        </td>
                                        <td className="px-1 py-1.5 align-top">{canAdd && removeButton(i)}</td>
                                    </tr>
                                )
                            })}
                            {value.length === 0 && !search && (
                                <tr>
                                    <td colSpan={99} className="px-3 py-6 text-center text-muted-foreground">
                                        {emptyText}
                                    </td>
                                </tr>
                            )}
                            {canAdd && draft && (
                                <DraftRow {...draft} span={colCount - 2} />
                            )}
                        </tbody>
                        {showTotals && (
                            <tfoot className="border-t bg-muted/20 text-sm tabular-nums" data-slot="line-totals">
                                {totalRows.map((r) => <TotalRow key={r.label} span={colCount - 2} {...r} />)}
                            </tfoot>
                        )}
                    </table>
                </div>
            )}

            {validation.form && value.length > 0 && <p role="alert" className="text-sm text-destructive">{validation.form}</p>}

            {undo && canAdd && (
                <p className="text-sm text-muted-foreground">
                    {t('lineItems.removed', { defaultValue: 'Renglón eliminado.' })}{' '}
                    <button
                        type="button"
                        className={cards ? 'min-h-11 px-2 font-medium underline' : 'underline'}
                        onClick={() => {
                            emit(undo)
                            setUndo(null)
                        }}
                    >
                        {t('lineItems.undo', { defaultValue: 'Deshacer' })}
                    </button>
                </p>
            )}

            <div className="flex flex-wrap items-center gap-3">
                {canAdd ? (
                    <div className="flex flex-wrap gap-1">
                        {onRequestProduct && !search && (
                            <Button type="button" size="sm" variant="outline" className={addClass} onClick={onRequestProduct}>
                                <Plus className="mr-1 size-4" />
                                {t('lineItems.addProduct', { defaultValue: 'Agregar producto' })}
                            </Button>
                        )}
                        <Button type="button" size="sm" variant="ghost" className={addClass} onClick={() => emit([...value, blankLine()])}>
                            <Plus className="mr-1 size-4" />
                            {t('lineItems.addLine', { defaultValue: 'Renglón libre' })}
                        </Button>
                        {allowSections && (
                            <>
                                <Button type="button" size="sm" variant="ghost" className={addClass} onClick={() => emit([...value, makeLine({ kind: 'section' })])}>
                                    <Heading className="mr-1 size-4" />
                                    {t('lineItems.addSection', { defaultValue: 'Sección' })}
                                </Button>
                                <Button type="button" size="sm" variant="ghost" className={addClass} onClick={() => emit([...value, makeLine({ kind: 'note' })])}>
                                    <StickyNote className="mr-1 size-4" />
                                    {t('lineItems.addNote', { defaultValue: 'Nota' })}
                                </Button>
                            </>
                        )}
                    </div>
                ) : null}
            </div>
        </div>
    )
}

/** Capturar a mano un campo con aviso de catálogo responde el aviso: deja de ofrecer «aplicar» para ese campo. */
function withoutAnsweredPending(line: LineItem, p: Partial<LineItem>): LineItem {
    if (!line.catalog_pending) return line
    const pending = { ...line.catalog_pending }
    for (const k of Object.keys(p)) delete (pending as Record<string, unknown>)[k]
    const { catalog_pending: _drop, ...rest } = line
    return Object.keys(pending).length > 0 ? { ...rest, catalog_pending: pending } : rest
}

/** Mismo componente. El nombre anterior sigue exportado. */
export const LineItemsEditor = DocumentLinesGrid

function toNum(n: number): number {
    return Number.isFinite(n) ? n : 0
}

/**
 * Renglón vacío del final, siempre listo para buscar: el buscador vive en la
 * celda «Descripción» (no en una barra a todo lo ancho). Elegir agrega el
 * producto; Enter con texto sin coincidencias lo agrega como renglón libre.
 */
interface ProductSearchRowProps {
    onCreate?: (query: string) => void
    entityLabel?: string
    search: NonNullable<DocumentLinesGridProps['search']>
    warehouseId?: string
    currency?: string
    onPick: (product: ProductResult, variant?: ProductVariant) => void
    onFree: (description: string) => void
    onAddBlank: () => void
    className?: string
}

function ProductSearchRow({ search, warehouseId, currency, onPick, onFree, onAddBlank, onCreate, entityLabel, className }: ProductSearchRowProps) {
    const { t } = useTranslation()
    const [text, setText] = useState('')
    return (
        <LineProductCell
            search={search}
            text={text}
            onTextChange={setText}
            onPick={(p, v) => {
                setText('')
                onPick(p, v)
            }}
            onKeyDownClosed={(e) => {
                if (e.key !== 'Enter') return
                e.preventDefault()
                const typed = text.trim()
                setText('')
                if (typed) onFree(typed)
                else onAddBlank()
            }}
            warehouseId={warehouseId}
            currency={currency}
            ariaLabel={t('lineItems.searchProduct', { defaultValue: 'Buscar producto' })}
            className={className}
            dataCell="search"
            onCreate={
                onCreate
                    ? (q) => {
                          setText('')
                          onCreate(q)
                      }
                    : undefined
            }
            entityLabel={entityLabel}
        />
    )
}

/** El buscador como última fila de la tabla. `span`: columnas antes de «Importe» y acciones. */
function DraftRow({ span, ...row }: ProductSearchRowProps & { span: number }) {
    return (
        <tr className="border-t border-dashed" data-slot="line-draft-row">
            {/* El buscador vive SOLO en la celda «Descripción», como cualquier
                renglón: no invade Cant./Precio/Desc. (esas celdas quedan vacías
                hasta elegir producto). */}
            <td className={CELL}>
                <ProductSearchRow {...row} className="border-dashed bg-transparent shadow-none" />
            </td>
            {Array.from({ length: Math.max(0, span - 1) }, (_, i) => (
                <td key={i} aria-hidden />
            ))}
            <td aria-hidden />
            <td aria-hidden />
        </tr>
    )
}

/** Fila de totales alineada a la columna «Importe». */
function TotalRow({ span, label, value, slot, strong }: { span: number; label: string; value: string; slot?: string; strong?: boolean }) {
    return (
        <tr className={strong ? 'font-semibold' : 'text-muted-foreground'}>
            <td colSpan={span} className="px-3 py-1 text-right">{label}</td>
            <td className={'px-3 py-1 text-right ' + (strong ? 'text-base text-foreground' : 'text-foreground')} data-slot={slot}>
                {value}
            </td>
            <td />
        </tr>
    )
}

/** Borrar renglón: aparece al pasar o enfocar la fila (siempre visible en móvil). */
const DELETE =
    'size-8 text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 max-sm:opacity-100'

/** Lápiz «Editar producto» dentro de la celda: al pasar o enfocar la fila; siempre con teclado y en móvil. */
const EDIT =
    'absolute right-0.5 top-1/2 size-7 -translate-y-1/2 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100 group-focus-within:opacity-100 max-sm:opacity-100'

/** Celda densa: misma altura en todos los renglones. */
const CELL = 'px-2 py-1.5 align-top'
/** Inputs de celda: un poco más bajos que los del formulario (densidad de editor). */
const INPUT = 'h-8'
/** Numéricos: alineados a la derecha y con cifras tabulares. */
const NUM = 'h-8 text-right tabular-nums'

/** Tamaños de los controles en la tabla (densos) y en las tarjetas (dedo: 44 px). */
const TABLE_SIZE = {
    input: INPUT,
    num: NUM,
    qty: 'h-8 w-14 text-right tabular-nums',
    step: 'size-7',
    kind: 'h-8 px-1.5',
    remove: DELETE,
    edit: EDIT,
    editPad: ' pr-9',
}
const CARD_SIZE: typeof TABLE_SIZE = {
    input: 'h-11',
    num: 'h-11 text-right tabular-nums',
    qty: 'h-11 w-16 text-center tabular-nums',
    step: 'size-11',
    kind: 'h-11 min-w-11 px-2',
    remove: 'size-11 shrink-0 text-muted-foreground hover:text-destructive',
    edit: 'absolute right-0 top-0 size-11 text-muted-foreground hover:text-foreground',
    editPad: ' pr-12',
}

/** Campos del detalle de la tarjeta, en orden (las columnas no declaradas se omiten). */
const CARD_FIELDS = ['unit_price', 'discount', 'tax', 'unit', 'lot', 'dot', 'technician'] as const
/** Columnas cuyo error viaja con otro nombre de campo. */
const CARD_ERROR_FIELD: Partial<Record<(typeof CARD_FIELDS)[number], keyof LineItem>> = { tax: 'tax_rate', technician: 'technician_id' }

/**
 * Renglón como tarjeta (teléfono). Plegada: producto, cantidad × precio, importe
 * y stepper. Tocar el cuerpo abre el resto de las columnas en dos columnas.
 */
function LineCard({
    lineKey,
    startOpen,
    thumb,
    name,
    detail,
    amount,
    issues,
    warning,
    notice,
    cells,
    fields,
    remove,
}: {
    lineKey: string
    /** Solo cuenta al montar: completar el dato no debe cerrar la tarjeta a media captura. */
    startOpen: boolean
    thumb: ReactNode
    name: string
    detail: string
    amount: string
    issues: string[]
    warning?: string
    notice: ReactNode
    cells: Record<(typeof CARD_FIELDS)[number] | 'description' | 'quantity', ReactNode>
    fields: Array<{ key: (typeof CARD_FIELDS)[number]; label: string; error?: string }>
    remove: ReactNode
}) {
    const { t } = useTranslation()
    const [open, setOpen] = useState(startOpen)
    const id = useId()
    return (
        <li className="group rounded-lg border bg-card/40 p-2" data-slot="line-card" data-line-key={lineKey} data-state={open ? 'open' : 'closed'}>
            <button
                type="button"
                aria-expanded={open}
                aria-controls={id}
                onClick={() => setOpen(!open)}
                className="flex min-h-11 w-full items-center gap-2 rounded-md px-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
            >
                {thumb}
                <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 break-words text-sm font-medium">{name || t('lineItems.untitled', { defaultValue: 'Renglón sin descripción' })}</span>
                    <span className="block truncate text-xs tabular-nums text-muted-foreground">{detail}</span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums" data-slot="line-amount">{amount}</span>
                <ChevronDown className={'size-4 shrink-0 text-muted-foreground transition-transform ' + (open ? 'rotate-180' : '')} aria-hidden />
            </button>
            {!open && issues.length > 0 && <p className="px-1 text-xs text-destructive">{issues.join(' · ')}</p>}
            {!open && issues.length === 0 && warning && <p className="px-1 text-xs text-muted-foreground">{warning}</p>}
            {notice && <div className="px-1">{notice}</div>}
            <div className="mt-1 flex items-start justify-between gap-2">
                <div>{cells.quantity}</div>
                {remove}
            </div>
            <div id={id} hidden={!open}>
                {open && (
                    <div className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 border-t pt-2">
                        <div className="col-span-2 min-w-0">{cells.description}</div>
                        {fields.map((f) => (
                            <div key={f.key} className="min-w-0" data-field={f.key}>
                                <span className="mb-1 block text-xs text-muted-foreground" aria-hidden>{f.label}</span>
                                {cells[f.key]}
                                {f.error && <p className="mt-0.5 text-xs text-destructive">{f.error}</p>}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </li>
    )
}
