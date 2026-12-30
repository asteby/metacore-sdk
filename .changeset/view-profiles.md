---
"@asteby/metacore-runtime-react": minor
"@asteby/metacore-ui": minor
"@asteby/metacore-i18n": minor
---

View profiles: the host says, per surface (`table`, `card`, `form`, `detail`), what is main, what waits one tap away and what an organization does not use (`view_profile` and `view_levels` in the metadata). Without `view_profile` nothing changes.

- Tables: secondary columns start hidden and stay in the column picker; `off` columns are not created, so no picker, header menu or filter offers them.
- Phone cards have their own level: secondary values open with "Ver más", `off` ones never show. The kanban card follows the same level.
- Record dialog, detail and `DynamicForm` (new `viewMeta` prop): the main fields first, in one plain list up to 12, then "Más campos (N)" (`viewProfile.moreFields`). Secondary relations fold into one line with their count. Fields that are not on screen are neither sent nor emptied; a server error on one of them opens and focuses it.
- Data held in an `off` field is announced with one quiet line, "Hay N datos más" (`viewProfile.moreData`), that opens it for that record.
- What each person shows or hides in a table is now remembered in their browser, per organization, user and model, and "Restablecer columnas" undoes it from the picker and the header menus.
- The column picker stays open while choosing several columns and no longer cuts long names.
- `DynamicForm` marks the fields a rejected `onSubmit` names (`errors`) instead of letting the error go unseen; child rows say why a save failed.
- New exports: `viewLevel`, `hasViewProfile`, `sortByViewOrder`, `columnCardLevel`.
