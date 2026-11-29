---
"@asteby/storefront-react": minor
---

Add shared storefront pieces, all additive: `useHydrated`; `AnnouncementBar` (`/ui`: rotates, pauses on hover AND focus independently, follows reduced motion live, and with `listFrom` shows every message as a list from a breakpoint); `Money` gains `freeLabel`, `homeCurrency` and `currencyDisplay` `auto | international` (the international symbol such as `MX$`; without them it renders exactly as before) backed by the new `formatMoneyDisplay`; and `PendingPaymentView` with `pendingPaymentStatus`, `pendingPaymentViewMessages` and the `PendingCheckoutPayment` type (`/payments`), built on `usePendingPaymentWatch` and `PaymentChallenge`, with per-status titles, `renderAmount` / `moneyFormat`, the charge note and every text overridable through `messages`.
