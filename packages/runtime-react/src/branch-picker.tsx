/**
 * BranchPicker: the one branch selector primitive, built on the metacore-ui
 * Select (Radix: keyboard, typeahead, aria). Hosts render it from their
 * `CreateDestination` chooser instead of a native <select> or a private Select.
 *
 * States: loading, error (with retry), empty (no authorized branch), a single
 * branch (shown, never auto-chosen: the host decides) and N branches.
 */
import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@asteby/metacore-ui/primitives'

export interface BranchPickerOption {
  id: string
  name: string
  /** Secondary text, e.g. the branch code or its country. */
  description?: string
}

export interface BranchPickerProps {
  branches: readonly BranchPickerOption[]
  value?: string
  onChange: (branchId: string) => void
  loading?: boolean
  /** Truthy when the list could not be loaded; shows the message and, with `onRetry`, a retry button. */
  error?: string | boolean
  onRetry?: () => void
  disabled?: boolean
  label?: string
  placeholder?: string
  className?: string
}

export function BranchPicker({ branches, value, onChange, loading, error, onRetry, disabled, label, placeholder, className }: BranchPickerProps) {
  const { t } = useTranslation()
  const labelId = useId()
  const text = label ?? t('branch.picker_label', { defaultValue: 'Sucursal' })
  if (error) {
    return (
      <div role="alert" className={`flex items-center gap-2 text-sm text-destructive ${className ?? ''}`}>
        <span>{typeof error === 'string' ? error : t('branch.picker_error', { defaultValue: 'No se pudieron cargar las sucursales.' })}</span>
        {onRetry && <Button type="button" variant="outline" size="sm" onClick={onRetry}>{t('common.retry', { defaultValue: 'Reintentar' })}</Button>}
      </div>
    )
  }
  if (!loading && branches.length === 0) {
    return <p role="status" className={`text-sm text-muted-foreground ${className ?? ''}`}>{t('branch.picker_empty', { defaultValue: 'No tienes sucursales disponibles.' })}</p>
  }
  return (
    <div className={className}>
      <span id={labelId} className="sr-only">{text}</span>
      <Select value={value ?? ''} onValueChange={onChange} disabled={disabled || loading}>
        <SelectTrigger aria-labelledby={labelId} aria-busy={loading || undefined}>
          <SelectValue placeholder={loading ? t('common.loading', { defaultValue: 'Cargando…' }) : placeholder ?? text} />
        </SelectTrigger>
        <SelectContent>
          {branches.map((b) => (
            <SelectItem key={b.id} value={b.id}>
              {b.name}{b.description && <span className="ms-2 text-xs text-muted-foreground">{b.description}</span>}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
