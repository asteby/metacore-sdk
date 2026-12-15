// Confirmación tipada de acciones (manifest v3 `confirm_typed` + `tone`).
//
// Contrato (kernel: runtime/webhookout/confirm.go, manifest/v3/types.go):
//   - La metadata de la acción trae `confirmTyped: { field }` y `tone`.
//   - `field` es una COLUMNA del registro; la persona debe teclear el valor
//     actual de esa columna (p. ej. el id o el nombre de la instancia).
//   - El texto viaja en el payload como `confirm_text`. El servidor lo compara
//     contra el valor ACTUAL del registro: recorta espacios en los extremos y
//     después es exacto y sensible a mayúsculas. Un valor vacío nunca confirma.
//   - `tone: "danger"` es solo UI: botón destructivo + icono de advertencia.
//
// El servidor es la autoridad (rechaza sin `confirm_text` correcto); esto solo
// hace usable la protección: el botón de confirmar queda deshabilitado hasta
// que el texto coincide (misma regla que el servidor: trim + exacto).
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type RefObject } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Input } from '@asteby/metacore-ui/primitives'
import { FieldLabel } from './field-grid'
import { useBundledTranslation, type TranslationBundles } from './bundled-translation'

/** Clave del payload que el servidor valida (`webhookout.ConfirmTextKey`). */
export const CONFIRM_TEXT_KEY = 'confirm_text'

const BUNDLES: TranslationBundles = {
    es: {
        'typedConfirm.label': 'Para confirmar, escribe {{value}}',
        'typedConfirm.hint': 'Debe coincidir exactamente (mayúsculas y minúsculas). El botón se habilita al coincidir.',
        'typedConfirm.unavailable': 'Este registro no tiene un valor para confirmar, así que la acción no se puede ejecutar.',
        'typedConfirm.danger': 'Acción peligrosa',
    },
    en: {
        'typedConfirm.label': 'To confirm, type {{value}}',
        'typedConfirm.hint': 'It must match exactly (case-sensitive). The button is enabled once it matches.',
        'typedConfirm.unavailable': 'This record has no value to confirm, so the action cannot run.',
        'typedConfirm.danger': 'Dangerous action',
    },
}

interface TypedConfirmAction {
    confirmTyped?: { field?: string } | null
    tone?: string
}

/** Columna que hay que teclear, o null si la acción no pide confirmación tipada. */
export function confirmTypedField(action: unknown): string | null {
    const a = action as (TypedConfirmAction & { confirm_typed?: { field?: string } | null }) | null | undefined
    const field = (a?.confirmTyped ?? a?.confirm_typed)?.field
    return typeof field === 'string' && field.trim() !== '' ? field.trim() : null
}

/** `tone: "danger"` (la única que cambia la UI). */
export function isDangerTone(action: unknown): boolean {
    return (action as TypedConfirmAction | null | undefined)?.tone === 'danger'
}

/**
 * Valor que la persona debe teclear: el actual de `confirmTyped.field` en el
 * registro, como texto. null = no hay nada que confirmar (acción sin
 * confirm_typed, o registro sin valor: el servidor también lo rechaza).
 */
export function typedConfirmExpected(action: unknown, record: unknown): string | null {
    const field = confirmTypedField(action)
    if (!field) return null
    const v = (record as Record<string, unknown> | null | undefined)?.[field]
    if (typeof v === 'string') return v === '' ? null : v
    if (typeof v === 'number' || typeof v === 'boolean') return String(v)
    return null
}

/** Misma regla que el servidor: se recortan los extremos, el resto es exacto. */
export function typedConfirmMatches(typed: string, expected: string | null): boolean {
    return expected != null && expected !== '' && typed.trim() === expected
}

export interface TypedConfirmState {
    /** La acción declara confirm_typed. */
    required: boolean
    /** Valor a teclear (null si falta en el registro: la acción queda bloqueada). */
    expected: string | null
    typed: string
    setTyped: (v: string) => void
    /** true cuando no se exige o ya coincide. Gobierna `disabled` del botón. */
    canConfirm: boolean
    /** `{ confirm_text }` para mezclar en el payload; `{}` si no se exige. */
    payload: Record<string, string>
    inputRef: RefObject<HTMLInputElement | null>
    /** Para `onOpenAutoFocus` del contenido del diálogo: enfoca el input. */
    focusInput: (e: Event) => void
    /** Tone danger: destructivo + icono. */
    danger: boolean
}

export function useTypedConfirm(action: unknown, record: unknown, open: boolean): TypedConfirmState {
    const required = confirmTypedField(action) !== null
    const expected = typedConfirmExpected(action, record)
    const [typed, setTyped] = useState('')
    const inputRef = useRef<HTMLInputElement | null>(null)
    // Cada apertura empieza vacía: lo tecleado antes no autoriza la siguiente.
    useEffect(() => {
        if (!open) setTyped('')
    }, [open])
    const focusInput = useCallback((e: Event) => {
        if (!required) return
        e.preventDefault()
        inputRef.current?.focus()
    }, [required])
    const canConfirm = !required || typedConfirmMatches(typed, expected)
    return {
        required,
        expected,
        typed,
        setTyped,
        canConfirm,
        payload: required ? { [CONFIRM_TEXT_KEY]: typed.trim() } : {},
        inputRef,
        focusInput,
        danger: isDangerTone(action),
    }
}

/** Clases del sistema de diseño para el botón de confirmar con `tone: danger`. */
export const DANGER_BUTTON_CLASS = 'bg-destructive text-white hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:bg-destructive/60'

export interface TypedConfirmFieldProps {
    state: TypedConfirmState
    /** Enter con coincidencia: ejecuta la acción. */
    onSubmit?: () => void
    disabled?: boolean
    className?: string
}

/**
 * Input de confirmación tipada: instrucción con el valor requerido, input con
 * label/aria-describedby y Enter que confirma solo si coincide. Escape lo
 * resuelve el diálogo que lo contiene (cierra sin ejecutar).
 */
export function TypedConfirmField({ state, onSubmit, disabled, className }: TypedConfirmFieldProps) {
    const { t } = useBundledTranslation(BUNDLES, { fallback: 'es' })
    const uid = 'typed-confirm-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
    if (!state.required) return null
    const inputId = `${uid}-input`
    const hintId = `${uid}-hint`
    const blocked = state.expected == null
    const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
        if (e.key !== 'Enter') return
        e.preventDefault()
        if (state.canConfirm && !disabled) onSubmit?.()
    }
    return (
        <div className={'flex flex-col gap-2 ' + (className ?? '')} data-typed-confirm="">
            {state.danger && (
                <div className="flex items-center gap-2 text-sm font-medium text-destructive" data-testid="typed-confirm-danger">
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    <span>{t('typedConfirm.danger')}</span>
                </div>
            )}
            {blocked ? (
                <p id={hintId} role="alert" className="text-sm text-destructive">
                    {t('typedConfirm.unavailable')}
                </p>
            ) : (
                <>
                    <FieldLabel htmlFor={inputId}>
                        {t('typedConfirm.label', { value: state.expected })}
                    </FieldLabel>
                    <Input
                        id={inputId}
                        ref={state.inputRef}
                        value={state.typed}
                        onChange={(e) => state.setTyped(e.target.value)}
                        onKeyDown={onKeyDown}
                        disabled={disabled}
                        autoComplete="off"
                        autoCapitalize="off"
                        autoCorrect="off"
                        spellCheck={false}
                        aria-describedby={hintId}
                        aria-invalid={state.typed !== '' && !state.canConfirm ? true : undefined}
                        data-testid="typed-confirm-input"
                    />
                    <p id={hintId} className="text-xs text-muted-foreground">
                        {t('typedConfirm.hint')}
                    </p>
                </>
            )}
        </div>
    )
}
