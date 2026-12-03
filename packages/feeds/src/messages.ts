import type { TranslateFn } from './types'

/**
 * Spanish catalog (reference set of keys) for @asteby/metacore-feeds.
 * Stable codes allow hosts to override via `locale`, `messages`, or `t`.
 */
export const FEEDS_MESSAGES_ES = {
  'feeds.mapper.title': 'Mapeo de columnas',
  'feeds.mapper.empty': 'Sube o selecciona un archivo para detectar sus columnas.',
  'feeds.mapper.column_header': 'Columna del archivo',
  'feeds.mapper.target_field': 'Campo destino',
  'feeds.mapper.ignore': 'Ignorar',
  'feeds.mapper.missing_key': 'Falta asignar la columna llave ({{key}}).',
  'feeds.mapper.decimal_label': 'Formato de números',
  'feeds.mapper.decimal.auto': 'Auto',
  'feeds.mapper.decimal.dot': '1,059.32',
  'feeds.mapper.decimal.comma': '1.059,32',
  'feeds.mapper.error_cells_label': 'Celdas con error (#N/D)',
  'feeds.mapper.error_cells.as_zero': 'Contar 0',
  'feeds.mapper.error_cells.skip': 'No tocar saldo',
  'feeds.mapper.preview_rows': 'Mostrando {{shown}} de {{total}} filas',

  'feeds.guard.limit': 'Límite: {{value}}{{unit}}',
  'feeds.guard.actual': 'Actual: {{value}}{{unit}}',
  'feeds.guard.passed': 'Dentro del límite',
  'feeds.guard.breached': 'Supera el límite',

  'feeds.diff.search': 'Buscar por SKU o almacén…',
  'feeds.diff.filter.label': 'Filtrar cambios',
  'feeds.diff.filter.all': 'Todas ({{n}})',
  'feeds.diff.filter.changed': 'Cambios ({{n}})',
  'feeds.diff.filter.unknown': 'Desconocidos ({{n}})',
  'feeds.diff.filter.missing': 'Ausentes ({{n}})',
  'feeds.diff.filter.issues': 'Avisos ({{n}})',
  'feeds.diff.col.key': 'SKU / Llave',
  'feeds.diff.col.warehouse': 'Almacén / Campo',
  'feeds.diff.col.old': 'Anterior',
  'feeds.diff.col.new': 'Nuevo',
  'feeds.diff.col.delta': 'Delta',
  'feeds.diff.col.action': 'Acción',
  'feeds.diff.empty': 'No hay filas que coincidan con el filtro.',
  'feeds.diff.loading': 'Calculando simulación…',
  'feeds.diff.unknown_badge': 'SKU desconocido',
  'feeds.diff.missing_badge': 'Ausente en archivo',
  'feeds.diff.more': 'Ver {{n}} filas más',
  'feeds.diff.stat.total': 'Filas',
  'feeds.diff.stat.changed': 'Cambian',
  'feeds.diff.stat.unchanged': 'Sin cambio',
  'feeds.diff.stat.unknown': 'Desconocidos',
  'feeds.diff.stat.invalid': 'Inválidas',

  'feeds.schedule.presets': 'Horarios frecuentes',
  'feeds.schedule.preset.daily_7': 'Todos los días · 07:00',
  'feeds.schedule.preset.weekdays_6': 'Lun–Vie · 06:00',
  'feeds.schedule.preset.mon_sat_22': 'Lun–Sáb · 22:00',
  'feeds.schedule.preset.hourly': 'Cada hora',
  'feeds.schedule.cron_label': 'Expresión cron',
  'feeds.schedule.cron_placeholder': '0 7 * * *',
  'feeds.schedule.cron_invalid': 'Expresión cron inválida (se esperan 5 campos: min hora día mes día-semana).',
  'feeds.schedule.tz_label': 'Zona horaria',
  'feeds.schedule.on_missing_label': 'Si no llega la lista',
  'feeds.schedule.on_missing.notify': 'Avisar',
  'feeds.schedule.on_missing.ignore': 'Ignorar',
  'feeds.schedule.on_missing.fail': 'Marcar fallo',
} as const

export type FeedsMessageKey = keyof typeof FEEDS_MESSAGES_ES
export type FeedsMessages = Record<FeedsMessageKey, string>

export const FEEDS_MESSAGES_EN: FeedsMessages = {
  'feeds.mapper.title': 'Column mapping',
  'feeds.mapper.empty': 'Upload or select a file to detect its columns.',
  'feeds.mapper.column_header': 'Source column',
  'feeds.mapper.target_field': 'Target field',
  'feeds.mapper.ignore': 'Ignore',
  'feeds.mapper.missing_key': 'Missing required key column ({{key}}).',
  'feeds.mapper.decimal_label': 'Number format',
  'feeds.mapper.decimal.auto': 'Auto',
  'feeds.mapper.decimal.dot': '1,059.32',
  'feeds.mapper.decimal.comma': '1.059,32',
  'feeds.mapper.error_cells_label': 'Error cells (#N/D)',
  'feeds.mapper.error_cells.as_zero': 'Treat as 0',
  'feeds.mapper.error_cells.skip': 'Leave unchanged',
  'feeds.mapper.preview_rows': 'Showing {{shown}} of {{total}} rows',

  'feeds.guard.limit': 'Limit: {{value}}{{unit}}',
  'feeds.guard.actual': 'Observed: {{value}}{{unit}}',
  'feeds.guard.passed': 'Within limit',
  'feeds.guard.breached': 'Breaches limit',

  'feeds.diff.search': 'Search by SKU or warehouse…',
  'feeds.diff.filter.label': 'Filter changes',
  'feeds.diff.filter.all': 'All ({{n}})',
  'feeds.diff.filter.changed': 'Changed ({{n}})',
  'feeds.diff.filter.unknown': 'Unknown ({{n}})',
  'feeds.diff.filter.missing': 'Missing ({{n}})',
  'feeds.diff.filter.issues': 'Issues ({{n}})',
  'feeds.diff.col.key': 'SKU / Key',
  'feeds.diff.col.warehouse': 'Warehouse / Field',
  'feeds.diff.col.old': 'Previous',
  'feeds.diff.col.new': 'New',
  'feeds.diff.col.delta': 'Delta',
  'feeds.diff.col.action': 'Action',
  'feeds.diff.empty': 'No rows match the current filter.',
  'feeds.diff.loading': 'Computing simulation…',
  'feeds.diff.unknown_badge': 'Unknown SKU',
  'feeds.diff.missing_badge': 'Missing from file',
  'feeds.diff.more': 'Show {{n}} more rows',
  'feeds.diff.stat.total': 'Rows',
  'feeds.diff.stat.changed': 'Changed',
  'feeds.diff.stat.unchanged': 'Unchanged',
  'feeds.diff.stat.unknown': 'Unknown',
  'feeds.diff.stat.invalid': 'Invalid',

  'feeds.schedule.presets': 'Common schedules',
  'feeds.schedule.preset.daily_7': 'Every day · 07:00',
  'feeds.schedule.preset.weekdays_6': 'Mon–Fri · 06:00',
  'feeds.schedule.preset.mon_sat_22': 'Mon–Sat · 22:00',
  'feeds.schedule.preset.hourly': 'Every hour',
  'feeds.schedule.cron_label': 'Cron expression',
  'feeds.schedule.cron_placeholder': '0 7 * * *',
  'feeds.schedule.cron_invalid': 'Invalid cron expression (expected 5 fields: min hour dom month dow).',
  'feeds.schedule.tz_label': 'Timezone',
  'feeds.schedule.on_missing_label': 'If the file does not arrive',
  'feeds.schedule.on_missing.notify': 'Notify',
  'feeds.schedule.on_missing.ignore': 'Ignore',
  'feeds.schedule.on_missing.fail': 'Mark failed',
}

export interface FeedsI18n {
  t?: TranslateFn
  locale?: string
  messages?: Partial<FeedsMessages>
}

export type FeedsT = (key: FeedsMessageKey, vars?: Record<string, string | number>) => string

function interpolate(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template
  return template.replace(/\{\{(\w+)\}\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{{${k}}}`))
}

export function makeT(customT?: TranslateFn, opts: { locale?: string; messages?: Partial<FeedsMessages> } = {}): FeedsT {
  const base: FeedsMessages = opts.locale?.toLowerCase().startsWith('en') ? FEEDS_MESSAGES_EN : FEEDS_MESSAGES_ES
  const catalog: FeedsMessages = opts.messages ? { ...base, ...opts.messages } : base
  return (key, vars) => {
    if (customT) {
      const out = customT(key, vars)
      if (out && out !== key) return out
    }
    return interpolate(catalog[key] ?? key, vars)
  }
}
