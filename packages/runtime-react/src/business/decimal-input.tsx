// DecimalInput — número con decimales que SÍ se puede teclear. Un input atado a
// `String(numero)` borra el punto de «12.» en cada tecla; aquí el texto crudo
// manda mientras se escribe y solo se emite cuando ya es un número. Interno.
import { useLayoutEffect, useRef, useState, type ComponentProps, type KeyboardEvent } from 'react'
import { Input } from '@asteby/metacore-ui'

/**
 * Texto → número, con coma o punto decimal (`12,5`, `12.5`, `1,234.50`,
 * `1.234,50`, `1,234,567`). `null` si está vacío, a medias (`-`) o no es un número.
 */
export function parseDecimal(text: string): number | null {
    let s = text.trim()
    // Un solo grupo sin decimales (`1,234`) se lee como decimal; dos o más, como miles.
    if (/^-?\d{1,3}((,\d{3})+\.\d*|(,\d{3}){2,})$/.test(s)) s = s.replace(/,/g, '')
    else if (/^-?\d{1,3}((\.\d{3})+,\d*|(\.\d{3}){2,})$/.test(s)) s = s.replace(/\./g, '')
    s = s.replace(',', '.')
    return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : null
}

const show = (n: number): string => (Number.isFinite(n) ? String(n) : '')

export interface DecimalInputProps extends Omit<ComponentProps<typeof Input>, 'value' | 'defaultValue' | 'onChange' | 'type' | 'inputMode'> {
    value: number
    /**
     * Solo números completos. Un campo vacío o a medias equivale al valor que
     * había al entrar: borrar «150» tecla a tecla no deja «1».
     */
    onValueChange: (value: number) => void
    /** Límite de captura (tope, no negativos). Si lo cambia, el texto muestra el resultado. */
    clamp?: (value: number) => number
}

export function DecimalInput({ value, onValueChange, clamp, onFocus, onBlur, onKeyDown, ...props }: DecimalInputProps) {
    /** Texto a medio escribir; `null` = se muestra `value`. */
    const [draft, setDraft] = useState<string | null>(null)
    // Con un ref booleano y no con el nodo: en React 18 `Input` no recibe `ref`.
    const focused = useRef(false)
    /** Valor al entrar al campo (o el último que llegó de fuera). */
    const start = useRef(value)
    const seen = useRef(value)
    const emitted = useRef(false)

    // Un cambio que no salió de aquí (stepper, catálogo, otro origen) siempre
    // gana al borrador; el eco del propio cambio lo respeta mientras hay foco.
    useLayoutEffect(() => {
        const echo = emitted.current
        emitted.current = false
        if (Object.is(seen.current, value)) return
        seen.current = value
        if (echo && focused.current) return
        start.current = value
        setDraft(null)
    })

    const read = (text: string) => {
        const parsed = parseDecimal(text)
        const next = parsed != null && clamp ? clamp(parsed) : parsed
        return { next, clamped: next !== parsed }
    }

    const type = (text: string) => {
        const { next, clamped } = read(text)
        setDraft(clamped && next != null ? show(next) : text)
        const out = next ?? start.current
        if (Object.is(out, value)) return
        emitted.current = true
        onValueChange(out)
    }

    return (
        <Input
            {...props}
            type="text"
            inputMode="decimal"
            autoComplete="off"
            value={draft ?? show(value)}
            onChange={(e) => type(e.target.value)}
            onFocus={(e) => {
                focused.current = true
                start.current = value
                e.target.select()
                onFocus?.(e)
            }}
            onBlur={(e) => {
                // Lo válido ya se emitió: aquí solo se normaliza («12,» → 12) o,
                // si quedó vacío o a medias, se ve el valor que había al entrar.
                focused.current = false
                setDraft(null)
                onBlur?.(e)
            }}
            onKeyDown={(e: KeyboardEvent<HTMLInputElement>) => {
                if (e.key === 'Enter') {
                    // Enter guarda: el valor pendiente va primero.
                    const { next } = read(e.currentTarget.value)
                    if (next != null && !Object.is(next, value)) {
                        emitted.current = true
                        onValueChange(next)
                    }
                    start.current = next ?? start.current
                    setDraft(null)
                }
                onKeyDown?.(e)
            }}
        />
    )
}
