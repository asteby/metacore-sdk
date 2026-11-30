---
"@asteby/metacore-runtime-react": patch
"@asteby/metacore-i18n": patch
---

Edit payload no longer overwrites columns the user can write but not read. A column absent from the record (omitted by the kernel's column read permission) is not sent empty on PUT/PATCH unless the user explicitly edits it, and the edit modal shows an accessible "no permission to view this field" hint (es/en).
