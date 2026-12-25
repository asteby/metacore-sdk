/** Opt in to an activity entry for an existing read-only capability query. */
export const diagnosticTraceHeaders = { 'X-Diagnostic-Trace': '1' } as const

type OperationHeaders = {
    get?: (name: string) => unknown
    [name: string]: unknown
}

/** Read the host-issued activity reference from a Fetch or Axios response. */
export function getOperationId(response: { headers?: Headers | OperationHeaders } | null | undefined): string | undefined {
    const headers = response?.headers
    if (!headers) return
    const value = typeof headers.get === 'function'
        ? headers.get('X-Operation-ID')
        : (headers as OperationHeaders)['x-operation-id'] ?? (headers as OperationHeaders)['X-Operation-ID']
    if (typeof value === 'string' && /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(value)) {
        return value
    }
}
