import { useState, type MouseEvent } from 'react'
// Per-file imports (never the barrel): see metacore-ui-budget.test.ts.
import { Alert, AlertDescription } from '@asteby/metacore-ui/primitives/alert'
import { Button } from '@asteby/metacore-ui/primitives/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@asteby/metacore-ui/primitives/dropdown-menu'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@asteby/metacore-ui/primitives/sheet'
import { destinationUrlFor, type StorefrontDestination } from '@asteby/storefront'
import { useMediaQuery } from '../use-media-query.js'
import { rememberDestination, type DestinationChoiceCookie } from './choice.js'
import { useCartQuantity } from './cart.js'
import { groupDestinations, useOptionalDestinationText, type DestinationTextProps } from './text.js'

export type DestinationSwitcherProps = DestinationTextProps & {
  className?: string
  /** Viewport where the destinations open in a `Sheet` instead of a menu. */
  mobileQuery?: string
  /** Cookie that remembers a manual choice (so `suggestDestination` stops suggesting). `false` writes none. */
  cookie?: DestinationChoiceCookie | false
}

type Target = { destination: StorefrontDestination; href: string }

/** Where the same page lives in `destination`: the equivalent page, or that destination's home when the page does not exist there. */
function hrefFor(destination: StorefrontDestination, ctxUrl: string | null, routeMap: Parameters<typeof destinationUrlFor>[2], profile: Parameters<typeof destinationUrlFor>[3]): string {
  const base = ctxUrl ?? `https://${destination.host}/`
  try {
    return destinationUrlFor(destination, base, routeMap, profile) ?? destinationUrlFor(destination, `https://${destination.host}/`) ?? '/'
  } catch {
    return destinationUrlFor(destination, `https://${destination.host}/`) ?? '/'
  }
}

/**
 * Destination selector. Each option is a real link (`destinationUrlFor`, same page in the other destination), so changing is a
 * document navigation and works without JavaScript (the options are repeated in `<noscript>`). Desktop: `DropdownMenu`
 * (arrow keys, type-ahead, Esc). Mobile: `Sheet`. Options are grouped by country when a country has several destinations. With a
 * cart open it first says how many pieces stay in the current destination and asks to confirm. Renders nothing without a
 * provider or with a single destination.
 */
export function DestinationSwitcher({ messages, className, mobileQuery = '(max-width: 767px)', cookie = {} }: DestinationSwitcherProps) {
  const text = useOptionalDestinationText(messages)
  const mobile = useMediaQuery(mobileQuery, false)
  const quantity = useCartQuantity()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState<Target | null>(null)
  if (!text || !text.ctx.hasChoice) return null
  const { ctx, t, plural } = text
  const { destination, profile } = ctx
  const groups = groupDestinations(profile, ctx.locale)
  const targets = new Map(profile.destinations.map((d) => [d.code, { destination: d, href: hrefFor(d, ctx.url, ctx.routeMap, profile) }]))
  const remember = (code: string) => {
    if (cookie !== false) {
      try {
        rememberDestination(code, cookie)
      } catch {
        /* cookies blocked: the link still navigates */
      }
    }
  }
  const choose = (target: Target) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (target.destination.code === destination.code) return
    if (quantity > 0) {
      e.preventDefault()
      setOpen(false)
      setPending(target)
      return
    }
    remember(target.destination.code)
  }

  const link = (d: StorefrontDestination, current: boolean) => (
    <a href={targets.get(d.code)!.href} hrefLang={d.default_locale} lang={d.default_locale} aria-current={current ? 'true' : undefined} onClick={choose(targets.get(d.code)!)}>
      <span>{d.name}</span>
      {current ? <span className="text-muted-foreground ms-1 text-xs">{t('switcher.current')}</span> : null}
    </a>
  )

  const trigger = (
    <Button type="button" variant="outline" size="sm" aria-label={`${t('switcher.label')}: ${destination.name}`} data-sf-destination-trigger="">
      {destination.name}
    </Button>
  )

  return (
    <div className={className} data-sf-destination-switcher="">
      {mobile ? (
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>{trigger}</SheetTrigger>
          <SheetContent side="bottom">
            <SheetHeader>
              <SheetTitle>{t('switcher.title')}</SheetTitle>
              <SheetDescription>{t('switcher.description')}</SheetDescription>
            </SheetHeader>
            <nav aria-label={t('switcher.label')} className="grid gap-4 px-4 pb-4">
              {groups.map((g) => (
                <section key={g.country} aria-label={g.label ?? undefined} className="grid gap-1">
                  {g.label ? <h3 className="text-muted-foreground text-xs font-medium">{g.label}</h3> : null}
                  <ul className="grid gap-1">
                    {g.destinations.map((d) => (
                      <li key={d.code} className="[&>a]:flex [&>a]:min-h-11 [&>a]:items-center [&>a]:rounded-md [&>a]:px-2 [&>a:hover]:bg-accent" data-sf-destination={d.code}>
                        {link(d, d.code === destination.code)}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </nav>
          </SheetContent>
        </Sheet>
      ) : (
        <DropdownMenu open={open} onOpenChange={setOpen}>
          <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {groups.map((g, i) => (
              <div key={g.country}>
                {i > 0 ? <DropdownMenuSeparator /> : null}
                <DropdownMenuGroup>
                  {g.label ? <DropdownMenuLabel>{g.label}</DropdownMenuLabel> : null}
                  {g.destinations.map((d) => (
                    <DropdownMenuItem key={d.code} asChild data-sf-destination={d.code}>
                      {link(d, d.code === destination.code)}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuGroup>
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      <noscript>
        <nav aria-label={t('switcher.label')}>
          <ul>
            {profile.destinations.map((d) => (
              <li key={d.code}>
                <a href={targets.get(d.code)!.href} hrefLang={d.default_locale}>
                  {d.name}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </noscript>
      {pending ? (
        <Alert role="status" className="mt-2" data-sf-destination-cart-notice="">
          <AlertDescription>
            <p>{plural('cart.notice', quantity, { destination: destination.name, target: pending.destination.name })}</p>
            <div className="flex gap-2">
              <Button asChild size="sm">
                <a
                  href={pending.href}
                  onClick={() => remember(pending.destination.code)}
                >
                  {t('cart.continue', { destination: pending.destination.name })}
                </a>
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={() => setPending(null)}>
                {t('cart.stay')}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      ) : null}
    </div>
  )
}
