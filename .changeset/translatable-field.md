---
"@asteby/metacore-runtime-react": minor
---

Add `TranslatableField` and `useTranslationDrafts`: a reusable language switch (one tab stop, arrows, Home/End) and per-language drafts with omit/delete/update patches, compare-and-set, jump to the language with an error and `translation_conflict` handling that keeps the operator's text. `DynamicRecordDialog` now uses them in place of its hand-written ES/EN toggle.
