import type { EventProps } from '@asteby/storefront/analytics'
import type { WhatsAppOpenEvent } from '../contact/context.js'
import { useTrack, type TrackFn } from './provider.js'

/**
 * The `contact.whatsapp` props of a WhatsApp `onOpen` event. The business phone in the event is deliberately left out:
 * analytics never carries phone numbers, not even the store's own.
 */
export function whatsappEventProps(e: Pick<WhatsAppOpenEvent, 'context' | 'source'>, handle?: string): EventProps<'contact.whatsapp'> {
  return { context: e.context, source: e.source, handle }
}

/** `onOpen` for `<WhatsAppLink>` / `<WhatsAppBubble>`: `<WhatsAppLink onOpen={useWhatsAppTrack()} />`. */
export function whatsappOpenHandler(track: TrackFn, handle?: string) {
  return (e: WhatsAppOpenEvent) => track('contact.whatsapp', whatsappEventProps(e, handle))
}

export function useWhatsAppTrack(handle?: string) {
  const track = useTrack()
  return (e: WhatsAppOpenEvent) => whatsappOpenHandler(track, handle)(e)
}
