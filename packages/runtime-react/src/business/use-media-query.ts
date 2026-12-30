// Consultas de pantalla para lo que CSS no resuelve (otro marcado, estilos en
// línea). Sin `matchMedia` (jsdom, SSR) la respuesta es `false`: se pinta la
// versión de escritorio, la misma de siempre.
import { useCallback, useSyncExternalStore } from 'react'

/** Bajo `sm`: los renglones se pintan como tarjetas y no como tabla. */
export const LINE_CARDS_QUERY = '(max-width: 639px)'
/** Bajo `md`: diálogos a pantalla completa y tablero compacto. */
export const PHONE_QUERY = '(max-width: 767px)'

const media = (query: string): MediaQueryList | undefined =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function' ? window.matchMedia(query) : undefined

/** Táctil como puntero principal: enfocar un buscador abre el teclado sobre las opciones. */
export const isCoarsePointer = (): boolean => media('(pointer: coarse)')?.matches ?? false

export function useMediaQuery(query: string): boolean {
    const subscribe = useCallback(
        (notify: () => void) => {
            const mql = media(query)
            mql?.addEventListener?.('change', notify)
            return () => mql?.removeEventListener?.('change', notify)
        },
        [query],
    )
    return useSyncExternalStore(
        subscribe,
        () => media(query)?.matches ?? false,
        () => false,
    )
}

export const useIsPhone = (): boolean => useMediaQuery(PHONE_QUERY)
