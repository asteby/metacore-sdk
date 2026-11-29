---
"@asteby/metacore-runtime-react": patch
---

Translation locales in create dialogs come only from the model's modal metadata, normalized to bare language codes (`es-MX` becomes `es`). The branch destination's `primaryLocale` and `locales` are deprecated and ignored; if the modal lacks either, no translation editor is offered.
