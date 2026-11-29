import * as React from 'react'
import { cn } from '@/lib/utils'
import {
  NativeSelectBase,
  NativeSelectOption,
  NativeSelectOptGroup,
  type NativeSelectBaseProps,
} from './native-select-base'

type NativeSelectProps = Omit<
  NativeSelectBaseProps,
  'wrapperClassName' | 'iconClassName'
>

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
 * For an unstyled, `tailwind-merge`-free variant use `native-select-base`.
 */
function NativeSelect({ className, ...props }: NativeSelectProps) {
  return (
    <NativeSelectBase
      wrapperClassName='group/native-select relative w-fit has-[select:disabled]:opacity-50'
      iconClassName='text-muted-foreground pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 opacity-50 select-none'
      className={cn(
        'border-input placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-ring/50 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:bg-input/30 dark:hover:bg-input/50 h-9 w-full min-w-0 appearance-none rounded-md border bg-transparent px-3 py-2 pr-9 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:pointer-events-none disabled:cursor-not-allowed data-[size=sm]:h-8',
        className
      )}
      {...props}
    />
  )
}

export { NativeSelect, NativeSelectOption, NativeSelectOptGroup }
export type { NativeSelectProps }
