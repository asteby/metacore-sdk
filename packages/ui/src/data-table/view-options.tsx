import { DropdownMenuTrigger } from '@radix-ui/react-dropdown-menu'
import { MixerHorizontalIcon } from '@radix-ui/react-icons'
import { type Table } from '@tanstack/react-table'
import { useTranslation } from 'react-i18next'
import { Button } from '@/primitives/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/primitives/dropdown-menu'

/** `table.options.meta` / `columnDef.meta`: offers to undo the person's own column choice. */
export type ColumnResetMeta = {
  onResetColumns?: () => void
  resetColumnsLabel?: string
}

type DataTableViewOptionsProps<TData> = {
  table: Table<TData>
}

export function DataTableViewOptions<TData>({
  table,
}: DataTableViewOptionsProps<TData>) {
  const { t } = useTranslation()
  // Set by a table that remembers what each person shows or hides.
  const reset = table.options.meta as ColumnResetMeta | undefined

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant='outline'
          size='sm'
          className='ms-auto hidden h-8 lg:flex'
        >
          <MixerHorizontalIcon className='size-4' />
          {t('datatable.view')}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end' className='min-w-44 max-w-72'>
        <DropdownMenuLabel>{t('datatable.columns')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {reset?.onResetColumns && (
          <>
            <DropdownMenuItem onSelect={reset.onResetColumns}>
              {reset.resetColumnsLabel}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        {table
          .getAllColumns()
          .filter(
            (column) =>
              typeof column.accessorFn !== 'undefined' && column.getCanHide()
          )
          .map((column) => {
            return (
              <DropdownMenuCheckboxItem
                key={column.id}
                className='first-letter:uppercase'
                // Several columns in one visit: the list stays open.
                onSelect={(event) => event.preventDefault()}
                checked={column.getIsVisible()}
                onCheckedChange={(value) => column.toggleVisibility(!!value)}
              >
                {(column.columnDef.meta as { label?: string } | undefined)
                  ?.label || column.id}
              </DropdownMenuCheckboxItem>
            )
          })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
