// Qué cambió la PERSONA en un formulario de documento. Los defaults, la
// contraparte y los widgets que escriben al montarse no cuentan: cerrar un
// documento recién abierto nunca debe preguntar si descartar.
import { useCallback, useMemo, useRef } from 'react'

const blank = (v: unknown) => v == null || v === ''
const same = (a: unknown, b: unknown) =>
    Object.is(a, b) || (blank(a) && blank(b)) || (typeof a === 'object' && typeof b === 'object' && JSON.stringify(a) === JSON.stringify(b))

export function useUserEdits() {
    const active = useRef(false)
    const before = useRef(new Map<string, unknown>())

    /** Para el contenedor: la primera interacción real (dedo, tecla, edición). */
    const rootProps = useMemo(() => {
        const wake = () => {
            active.current = true
        }
        return { onPointerDownCapture: wake, onKeyDownCapture: wake, onClickCapture: wake, onChangeCapture: wake }
    }, [])
    /** Llamar ANTES de escribir `key`, con el valor que tenía. */
    const note = useCallback((key: string, current: unknown) => {
        if (active.current && !before.current.has(key)) before.current.set(key, current)
    }, [])
    /** Algún campo tocado quedó distinto de como estaba. */
    const changed = useCallback((values: Record<string, unknown>) => [...before.current].some(([k, v]) => !same(values[k], v)), [])
    const reset = useCallback(() => {
        active.current = false
        before.current.clear()
    }, [])
    return { rootProps, note, changed, reset }
}
