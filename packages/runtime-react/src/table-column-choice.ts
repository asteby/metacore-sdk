// What each person shows or hides in a table, kept in their browser. Only the
// columns they touched are stored, per organization, user and model, so a later
// change of the organization's view still reaches everything else.
//
// Without a known organization and user nothing is stored, and a storage that
// fails is ignored: the choice then lasts until the page reloads.
import { useCallback, useState } from 'react'
import type { VisibilityState } from '@tanstack/react-table'
import { peekCacheScope } from './cache-scope'

const PREFIX = 'metacore:table-columns:v1'

/** Storage key for this account and model, or null when either is unknown. */
export function columnChoiceKey(model: string): string | null {
    const [org, user] = (peekCacheScope() ?? '').split(':')
    return org && user && model ? `${PREFIX}:${org}:${user}:${model}` : null
}

export function readColumnChoice(key: string | null): VisibilityState {
    if (!key) return {}
    try {
        const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? '{}')
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
        return Object.fromEntries(Object.entries(parsed).filter(([, v]) => typeof v === 'boolean')) as VisibilityState
    } catch {
        return {}
    }
}

function writeColumnChoice(key: string | null, choice: VisibilityState): void {
    if (!key) return
    try {
        if (Object.keys(choice).length === 0) localStorage.removeItem(key)
        else localStorage.setItem(key, JSON.stringify(choice))
    } catch {
        /* storage unavailable: the choice lasts until reload */
    }
}

/** The columns `next` shows or hides differently from `prev`. */
export function changedColumns(prev: VisibilityState, next: VisibilityState): VisibilityState {
    return Object.fromEntries(Object.entries(next).filter(([id, shown]) => shown !== (prev[id] ?? true)))
}

/** The person's choice for `model`: re-read when the model or the account changes. */
export function useColumnChoice(model: string) {
    const key = columnChoiceKey(model)
    // `own` tells apart two models with no known account.
    const own = key ?? `memory:${model}`
    const [state, setState] = useState(() => ({ own, choice: readColumnChoice(key) }))
    if (state.own !== own) setState({ own, choice: readColumnChoice(key) })
    const choice = state.own === own ? state.choice : readColumnChoice(key)

    const save = useCallback(
        (changes: VisibilityState) => {
            if (Object.keys(changes).length === 0) return
            writeColumnChoice(key, { ...readColumnChoice(key), ...changes })
            setState((prev) => ({ own, choice: { ...(prev.own === own ? prev.choice : readColumnChoice(key)), ...changes } }))
        },
        [key, own],
    )
    const reset = useCallback(() => {
        writeColumnChoice(key, {})
        setState({ own, choice: {} })
    }, [key, own])
    return { choice, save, reset }
}
