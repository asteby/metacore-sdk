import * as React from 'react'
import { ChevronDownIcon } from 'lucide-react'

type NativeSelectBaseProps = Omit<React.ComponentProps<'select'>, 'size'> & {
  /** Visual height token, exposed as `data-size` on the `<select>`. */
  size?: 'sm' | 'default'
  /** Class of the wrapper element (`data-slot="native-select-wrapper"`). */
  wrapperClassName?: string
  /** Class of the decorative chevron (`data-slot="native-select-icon"`). */
  iconClassName?: string
  /** Extra attributes for the wrapper (for example a consumer's own `data-*` hook). */
  wrapperProps?: Omit<React.ComponentProps<'div'>, 'className' | 'children'>
  /** Extra attributes for the chevron (for example a consumer's own `data-*` hook). */
  iconProps?: Omit<React.ComponentProps<'svg'>, 'className' | 'children'>
}

/**
 * The markup of `NativeSelect` with NO styling and NO class merging: wrapper, real `<select>` and decorative chevron,
 * classes passed through exactly as given. It does not import `tailwind-merge` / `clsx`, so a consumer that styles the
 * control with its own CSS (for example a plain-CSS storefront) pays only for the markup. `NativeSelect` (the shadcn
 * styled one) is this component plus the default utilities merged with `cn`.
 */
function NativeSelectBase({
  className,
  wrapperClassName,
  iconClassName,
  wrapperProps,
  iconProps,
  size = 'default',
  children,
  ...props
}: NativeSelectBaseProps) {
  return (
    <div data-slot='native-select-wrapper' {...wrapperProps} className={wrapperClassName}>
      <select
        data-slot='native-select'
        data-size={size}
        className={className}
        {...props}
      >
        {children}
      </select>
      <ChevronDownIcon
        aria-hidden='true'
        data-slot='native-select-icon'
        {...iconProps}
        className={iconClassName}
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

export { NativeSelectBase, NativeSelectOption, NativeSelectOptGroup }
export type { NativeSelectBaseProps }
