// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ColumnMapper, parsePreviewNumber } from './ColumnMapper'
import { GuardSlider } from './GuardSlider'
import { PlanDiffTable } from './PlanDiffTable'
import { SchedulePicker, isValidCronExpression } from './SchedulePicker'
import { FeedsProvider } from '../context'
import type { RunPlan } from '../types'

afterEach(cleanup)

describe('ColumnMapper', () => {
  const fields = [
    { value: 'sku', label: 'SKU (llave)' },
    { value: 'name', label: 'Descripción' },
    { value: 'stock.cdmx', label: 'Stock · CDMX', numeric: true },
    { value: 'ignore', label: 'Ignorar' },
  ]

  it('renders detected columns, annotates #N/D cells, and notifies on mapping change', () => {
    const onChange = vi.fn()
    const onDecimalChange = vi.fn()
    render(
      <ColumnMapper
        headers={['CODIGO', 'Existencia CDMX']}
        rows={[
          ['U4204', '31'],
          ['UD1003003', '#N/D'],
        ]}
        totalRows={5105}
        mapping={{ 0: 'sku', 1: 'stock.cdmx' }}
        fields={fields}
        decimal='auto'
        onDecimalChange={onDecimalChange}
        errorCells='as_zero'
        onChange={onChange}
      />,
    )

    expect(screen.getByText('CODIGO')).toBeTruthy()
    expect(screen.getByText(/#N\/D/)).toBeTruthy()
    expect(screen.getByText(/→ 0/)).toBeTruthy()
    expect(screen.getByText(/Mostrando 2 de 5105 filas/)).toBeTruthy()

    const select = screen.getByLabelText(/Campo destino: CODIGO/)
    fireEvent.change(select, { target: { value: 'ignore' } })
    expect(onChange).toHaveBeenCalledWith({ 0: 'ignore', 1: 'stock.cdmx' })

    fireEvent.click(screen.getByRole('button', { name: '1.059,32' }))
    expect(onDecimalChange).toHaveBeenCalledWith('comma')
  })

  it('shows alert when required key column is not mapped and empty state when no headers', () => {
    const { rerender } = render(
      <ColumnMapper
        headers={['CODIGO']}
        rows={[['U4204']]}
        mapping={{ 0: 'ignore' }}
        fields={fields}
        requiredKey='sku'
        onChange={vi.fn()}
      />,
    )
    expect(screen.getByRole('alert').textContent).toContain('sku')

    rerender(<ColumnMapper headers={[]} rows={[]} mapping={{}} fields={fields} onChange={vi.fn()} />)
    expect(screen.getByText(/Sube o selecciona un archivo/)).toBeTruthy()
  })

  it('parses dot and comma decimals accurately', () => {
    expect(parsePreviewNumber('1,059.32', 'dot')).toEqual({ kind: 'ok', value: 1059.32 })
    expect(parsePreviewNumber('1.059,32', 'comma')).toEqual({ kind: 'ok', value: 1059.32 })
    expect(parsePreviewNumber('#N/D', 'auto')).toEqual({ kind: 'nd' })
    expect(parsePreviewNumber('abc', 'auto')).toEqual({ kind: 'bad' })
  })
})

describe('GuardSlider', () => {
  it('renders value, calls onChange, and flags breach when observed exceeds threshold', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <GuardSlider
        label='Máximo de SKUs que cambian'
        hint='Si superan este umbral, mandar a revisión.'
        value={40}
        observed={12.5}
        onChange={onChange}
      />,
    )

    expect(screen.getByTestId('guard-slider-value').textContent).toBe('40%')
    expect(screen.getByText(/Dentro del límite/)).toBeTruthy()

    const slider = screen.getByRole('slider', { name: 'Máximo de SKUs que cambian' })
    fireEvent.change(slider, { target: { value: '25' } })
    expect(onChange).toHaveBeenCalledWith(25)

    rerender(
      <GuardSlider
        label='Máximo de SKUs que cambian'
        value={10}
        observed={25}
        onChange={onChange}
      />,
    )
    expect(screen.getByText(/Supera el límite/)).toBeTruthy()
  })
})

describe('PlanDiffTable', () => {
  const plan: RunPlan = {
    profile: 'preset:lista-existencias-2-bodegas@1',
    row_count: 10,
    valid_rows: 9,
    invalid_rows: 1,
    duplicate_rows: 0,
    issues: [{ row: 8, column: 'Existencia CDMX', code: 'error_cell', message: '#N/D convertido a 0' }],
    sink_plan: {
      kind: 'inventory.stock_snapshot',
      total_rows: 10,
      changed_rows: 2,
      unchanged_rows: 7,
      unknown_skus: ['NUEVO-123'],
      missing_skus: ['OLD-999'],
      changes: [
        { key: 'UKT309L', action: 'update', warehouse: 'EDO-MEX', old: 20, new: 24, delta: 4 },
        { key: 'UD12696', action: 'update', warehouse: 'CDMX', old: 110, new: 102, delta: -8 },
      ],
    },
  }

  it('renders stats, filters by category, and searches by SKU', () => {
    render(<PlanDiffTable plan={plan} />)

    expect(screen.getByText('UKT309L')).toBeTruthy()
    expect(screen.getByText('+4')).toBeTruthy()
    expect(screen.getByText('-8')).toBeTruthy()
    expect(screen.getByText('NUEVO-123')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: /Desconocidos \(1\)/ }))
    expect(screen.getByText('NUEVO-123')).toBeTruthy()
    expect(screen.queryByText('UKT309L')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Todas/ }))
    const search = screen.getByRole('searchbox')
    fireEvent.change(search, { target: { value: 'UD12696' } })
    expect(screen.getByText('UD12696')).toBeTruthy()
    expect(screen.queryByText('UKT309L')).toBeNull()
  })

  it('shows loading state when loading is true', () => {
    render(<PlanDiffTable loading />)
    expect(screen.getByRole('status').textContent).toContain('Calculando simulación')
  })
})

describe('SchedulePicker', () => {
  it('selects presets, validates cron, updates tz and on_missing, and supports English locale', () => {
    const onChange = vi.fn()
    const { rerender } = render(
      <FeedsProvider locale='en-US'>
        <SchedulePicker
          value={{ cron: '0 7 * * *', tz: 'America/Caracas', on_missing: 'notify' }}
          onChange={onChange}
        />
      </FeedsProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: /Mon–Fri/ }))
    expect(onChange).toHaveBeenCalledWith({
      cron: '0 6 * * 1-5',
      tz: 'America/Caracas',
      on_missing: 'notify',
    })

    fireEvent.click(screen.getByRole('button', { name: 'Mark failed' }))
    expect(onChange).toHaveBeenCalledWith({
      cron: '0 7 * * *',
      tz: 'America/Caracas',
      on_missing: 'fail',
    })

    rerender(
      <FeedsProvider locale='en-US'>
        <SchedulePicker value={{ cron: 'not-a-cron', tz: 'UTC', on_missing: 'ignore' }} onChange={onChange} />
      </FeedsProvider>,
    )
    expect(screen.getByRole('alert').textContent).toContain('Invalid cron expression')
    expect(isValidCronExpression('0 7 * * *')).toBe(true)
    expect(isValidCronExpression('0 7 * *')).toBe(false)
  })
})
