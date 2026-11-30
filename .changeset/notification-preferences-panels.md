---
"@asteby/metacore-notifications": minor
---

Per-user notification choice and per-role notification capabilities, aligned with metacore-kernel v0.339 (`notifications/choice.go`).

- `NotificationPreferencesPanel` uses the kernel choice model `{mode: 'all' | 'custom', rules, except}`: "All" lets the user switch single rules or a whole addon off (they go to `except`, new rules keep arriving); "Custom" lists only what is ticked (`addon.*` wildcards). A rejected change (unknown rule, empty catalog) shows `labels.choiceError` and leaves the choice untouched.
- New pure helpers with exact kernel semantics and parity tests built from the kernel's own cases: `tick`, `untick`, `expand`, `fromMuted`, `decide`, `allowedByChoice`, `covers`, `splitRuleId`, `validRuleId`, `ruleId`, `notificationCapability`, `NotificationChoiceError`. Unticking in "custom" expands only the wildcard of that rule's addon.
- `RoleNotificationCeilingPanel` is an embeddable component for ONE role (`roleId`), to be mounted in the role / permissions editor: each notification is the capability `notifications.<addon>.<key>`, shown as granted / not granted, with a per-addon switch. Saving is delegated to the injected client (`setRoleCapabilities(roleId, granted)`); the host owns the endpoints. It replaces the denial list per role.
- Both panels: loading / empty / error states, accessible names, unsaved-changes indicator (`onDirtyChange`, discard, `beforeunload`), per-role drafts, injectable labels.
- `createNotificationPreferencesClient` gains `getChoice`, `listNotifications`, `getRoleCapabilities`, `setRoleCapabilities`; it replaces `getRoleCeilings` / `saveRoleCeiling` (`useRoleNotificationCeilings` becomes `useRoleNotificationCapabilities`). It unwraps the envelope with `@asteby/metacore-lib/envelope` (new dependency).
