import * as React from 'react'
import { ChevronDownIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type NativeSelectProps = Omit<React.ComponentProps<'select'>, 'size'> & {
  /** Visual height, same scale as `SelectTrigger`. */
  size?: 'sm' | 'default'
}

/**
 * A native `<select>` styled with the same shadcn tokens as `SelectTrigger`.
 *
 * Unlike the Radix `Select` it needs no JavaScript to work: it renders the
 * real `<select>` + `<option>`s on the server, submits with a plain `<form>`,
 * and gets the platform's keyboard, screen-reader and mobile-picker behavior
 * for free. Use it for SSR forms (checkout, address) and wherever the
 * option list is long or the OS picker is preferable.
 *
 * `className` is applied to the `<select>`; every other prop (`name`,
 * `defaultValue`, `required`, `aria-*`, ...) is forwarded to it as well.
 */
function NativeSelect({
  className,
  size = 'default',
  children,
  ...props
}: NativeSelectProps) {
  return (
    <div
      data-slot='native-select-wrapper'
      className='group/native-select relative w-fit has-[select:disabled]:opacity-50'
    >
      <select
        data-slot='native-select'
        data-size={size}
        className={cn(
          'border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 dark:hover:bg-input/50 h-9 w-full min-w-0 appearance-none rounded-md border bg-transparent px-3 py-2 pr-9 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed data-[size=sm]:h-8',
          className
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon
        aria-hidden='true'
        data-slot='native-select-icon'
        className='text-muted-foreground pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 opacity-50 select-none'
      />
    </div>
  )
}

function NativeSelectOption({
  ...props
}: React.ComponentProps<'option'>) {
  return <option data-slot='native-select-option' {...props} />
}

function NativeSelectOptGroup({
  ...props
}: React.ComponentProps<'optgroup'>) {
  return <optgroup data-slot='native-select-optgroup' {...props} />
}

export { NativeSelect, NativeSelectOption, NativeSelectOptGroup }
export type { NativeSelectProps }
