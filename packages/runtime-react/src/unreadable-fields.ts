// Columnas que el usuario puede ESCRIBIR pero no LEER.
//
// Con el permiso de lectura por columna aplicado (kernel ColumnReadChecker), la
// respuesta del registro omite la columna para el rol que no puede leerla. El
// formulario de edición la sembraba como '' y el PUT/PATCH la mandaba vacía,
// pisando el valor guardado. Contrato: una columna que NO vino en el registro
// (valor `undefined`, distinto de `null`) es «no legible»; en edición solo viaja
// si el usuario la cambió explícitamente respecto a lo que se sembró.
//
// Rutas anidadas (`fiscal_data.mx_clave_prod_serv`, columna jsonb de una extensión):
// el backend filtra columnas de PRIMER nivel, así que lo que cuenta es la clave
// raíz. Si el contenedor viene (aunque sea `{}` o `null`) la ruta interna sin valor
// es «sin valor», no «no legible».

type KeyedField = { key: string; type?: string; readonly?: boolean; readOnly?: boolean }

const isWriteOnlyType = (f: KeyedField) => f.type === 'password'

/** La columna no vino en el registro que se edita (no legible para este rol). */
export function isUnreadableColumn(
    field: KeyedField,
    readRecord: (key: string) => unknown,
): boolean {
    if (isWriteOnlyType(field)) return false // los password nunca vienen: ya tienen su regla
    const dot = field.key.indexOf('.')
    // Ruta anidada: decide la presencia del contenedor de primer nivel.
    if (dot > 0) return readRecord(field.key.slice(0, dot)) === undefined
    return readRecord(field.key) === undefined
}

const sameValue = (a: unknown, b: unknown): boolean => {
    if (Object.is(a, b)) return true
    if (a == null && b == null) return true
    if (typeof a === 'object' && typeof b === 'object' && a && b) {
        try { return JSON.stringify(a) === JSON.stringify(b) } catch { return false }
    }
    return false
}

/**
 * Quita del payload de edición las columnas no legibles que el usuario no tocó
 * (siguen igual que su siembra). Un valor nuevo, o un vaciado explícito de lo que
 * el usuario había escrito, sí viaja. No toca columnas legibles: vaciar una
 * legible a propósito sigue enviándose.
 */
export function omitUnreadableUntouched(
    payload: Record<string, any>,
    fields: readonly KeyedField[] | undefined,
    readRecord: (key: string) => unknown,
    seeded: Record<string, any>,
): Record<string, any> {
    const out = { ...payload }
    for (const f of fields ?? []) {
        if (!(f.key in out)) continue
        if (!isUnreadableColumn(f, readRecord)) continue
        if (sameValue(out[f.key], seeded[f.key])) delete out[f.key]
    }
    return out
}
