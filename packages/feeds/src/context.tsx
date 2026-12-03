import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { makeT, type FeedsI18n, type FeedsMessages, type FeedsT } from './messages'
import type { TranslateFn } from './types'

export interface FeedsConfig extends FeedsI18n {}

const Ctx = createContext<FeedsConfig>({})

export function FeedsProvider({ children, ...config }: FeedsConfig & { children: ReactNode }) {
  const parent = useContext(Ctx)
  const value = useMemo(
    () => ({
      ...parent,
      ...config,
      messages: config.messages ? { ...parent.messages, ...config.messages } : parent.messages,
    }),
    [parent, config.locale, config.messages, config.t],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export interface FeedsUiProps {
  t?: TranslateFn
  locale?: string
  messages?: Partial<FeedsMessages>
}

export interface ResolvedFeedsUi {
  t: FeedsT
  locale: string
  i18n: FeedsI18n
}

export function useFeedsUi(p: FeedsUiProps = {}): ResolvedFeedsUi {
  const c = useContext(Ctx)
  const tIn = p.t ?? c.t
  const locale = p.locale ?? c.locale ?? 'es-MX'
  const messages = useMemo(
    () => (p.messages ? { ...c.messages, ...p.messages } : c.messages),
    [p.messages, c.messages],
  )
  const t = useMemo(() => makeT(tIn, { locale, messages }), [tIn, locale, messages])
  return { t, locale, i18n: { t: tIn, locale, messages } }
}
