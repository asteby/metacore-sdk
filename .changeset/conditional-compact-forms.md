---
"@asteby/metacore-runtime-react": minor
---

Conditional and compact record forms, readable phone cards.

- One visibility rule drives what a form shows, validates and submits. A field hidden by its section's `visible_when` no longer blocks the save nor travels in the payload.
- `org_unmet` fields (served by the host) hide unless the record holds data, code wrote a value into them, or the user presses "Mostrar N campos más" (`dynamic.show_more_fields`). `org_unmet` table columns start hidden and stay in the column picker.
- `create_default` seeds new records only; editing a stored empty value never turns it into the default.
- Record dialog and `DynamicForm`: every titled section folds, says how many fields hold data when closed (`dynamic.section_filled`) and opens itself on an error; a failed save moves the focus to the first marked field. A form with more than 12 fields and no sections folds the tail under "Más datos" (`dynamic.more_fields`).
- Wizards (`mode: "steps"`): a failed save goes back to the step that holds the first error.
- `DynamicForm`: a select option its sibling no longer allows is cleared even while its section is closed, and a required select with no option left (not shown) no longer blocks the save.
- A child row that takes values from its parent (`default_from_parent`) also gets `create_default`.
- Phones: the record dialog and the child-row form use the full screen, and child rows are cards instead of a wide table.
- Phone list cards: a model with no `card_role` gets a title, status and up to 2 figures guessed from its columns; empty rows are skipped and at most 4 show before "Ver más" (`dynamic.card_show_more`, `dynamic.card_show_less`). Desktop tables do not change.
- Phone list cards are shorter: the row menu sits in the head of the card (44px, no empty row at the bottom), a single figure takes one line (label, value), and a yes/no status always shows its label, on the subtitle line when there is one.
