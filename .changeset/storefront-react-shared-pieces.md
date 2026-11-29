---
"@asteby/storefront-react": minor
---

Add shared storefront pieces, all additive: `useHydrated`; `Money` gains `freeLabel` (text for a zero amount), `currencyDisplay="auto"` and `homeCurrency` (without them it renders exactly as before); `AnnouncementBar` (`/ui`, pauses on hover and focus, no rotation with reduced motion); and `PendingPaymentView` with `pendingPaymentStatus`, `pendingPaymentViewMessages` and the `PendingCheckoutPayment` type (`/payments`), built on `usePendingPaymentWatch` and `PaymentChallenge`, with every text overridable through `messages`.
