---
"@asteby/storefront": minor
"@asteby/storefront-react": minor
---

Abandoned-cart reminders (Storefront API 1.40) and one ETA rule.

`@asteby/storefront`: `CartBuyerInput` gains `consent` (`CartReminderConsentInput`: `reminders_email`, `reminders_whatsapp`, `notice_version`, `source`) and `locale`; `Cart.buyer` gains `consent` (`CartReminderConsent`). New typed client `carts.redeemReminder(id)` (`POST /storefront/cart-reminders/:id/redeem`, `{ state, cart? }`) and `carts.optOutReminder(id)` (`POST .../opt-out`, `{ opted_out, channels }`); every dead link is the same `404` (`StorefrontError`). Types `CartReminderState`, `CartReminderRedeemResult`, `CartReminderOptOutResult`. `@asteby/storefront/mock` serves both routes, validates and stores `buyer.consent` like the server, and `mock.announceReminder(cartId)` stands in for the abandoned-cart sweep. A store can drop its `as CartBuyerInput` cast and its hand-written redeem request.

`@asteby/storefront-react`: new `ConsentCheckbox` in `@asteby/storefront-react/ui` (native, never pre-checked, label, `aria-describedby` help, error state, optional privacy-notice link passed by props that opens in a new tab with a hidden warning; generic texts in es/en, overridable with `messages`; the consent wording is always the store's). `RestockForm` now uses it.

Behaviour change (ETA window): `rateEtaWindowMinutes` / `rateEtaMinutes` / `rateEta` now follow the single rule of the Go side (`shipspec.ETAWindow.Validate`, shared vector `eta.golden.json`): bounds are whole minutes in 1..43200 (30 days), `min <= max`, a one-sided pair is completed with the other bound, and an invalid window is IGNORED (falls back to days, then to the `eta` text). Before, a swapped window (`min > max`) was reordered and a window over 30 days was accepted; now both are ignored.
