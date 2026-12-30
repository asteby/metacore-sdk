import * as React from 'react'
import * as PopoverPrimitive from '@radix-ui/react-popover'
import { cn } from '@/lib/utils'

function Popover({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot='popover' {...props} />
}

function PopoverTrigger({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot='popover-trigger' {...props} />
}

const SEARCH_BOX = '[data-slot="command-input"], input[type="search"], input[role="combobox"]'

/**
 * Touch: focusing the search box of a list on open raises the on-screen
 * keyboard over the options. Focus goes to the list (or the panel) instead;
 * tapping the box still brings the keyboard. Other content, and every fine
 * pointer, keep Radix's behaviour.
 */
function keepKeyboardClosed(event: Event) {
  if (event.defaultPrevented || !window.matchMedia?.('(pointer: coarse)')?.matches) return
  const content = event.currentTarget as HTMLElement | null
  if (!content?.querySelector(SEARCH_BOX)) return
  event.preventDefault()
  const target = content.querySelector<HTMLElement>('[cmdk-root]') ?? content
  target.focus({ preventScroll: true })
}

function PopoverContent({
  className,
  align = 'center',
  sideOffset = 4,
  onOpenAutoFocus,
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal>
      <PopoverPrimitive.Content
        data-slot='popover-content'
        align={align}
        sideOffset={sideOffset}
        onOpenAutoFocus={(event) => {
          onOpenAutoFocus?.(event)
          keepKeyboardClosed(event)
        }}
        className={cn(
          'bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2 z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-md border p-4 shadow-md outline-hidden',
          className
        )}
        {...props}
      />
    </PopoverPrimitive.Portal>
  )
}

function PopoverAnchor({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot='popover-anchor' {...props} />
}

export { Popover, PopoverTrigger, PopoverContent, PopoverAnchor }
