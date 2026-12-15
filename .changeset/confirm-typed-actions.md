---
"@asteby/metacore-runtime-react": minor
"@asteby/metacore-sdk": minor
---

feat(runtime-react): confirmación tipada de acciones (`confirm_typed`) y `tone: "danger"`. El `ActionModalDispatcher` (confirmación, formulario y asistente) ahora dibuja un input que obliga a teclear el valor actual de `confirmTyped.field` del registro, mantiene deshabilitado el botón hasta que coincide (mismo criterio que el servidor: se recortan los extremos, el resto es exacto y sensible a mayúsculas) y envía el texto como `payload.confirm_text`. Con `tone: "danger"` el botón es destructivo y el diálogo lleva icono de advertencia. Teclado: foco inicial en el input (diálogo de confirmación), Enter confirma solo si coincide, Escape cancela. Textos es/en empaquetados. Nuevo: `TypedConfirmField`, `useTypedConfirm`, `confirmTypedField`, `isDangerTone`, `typedConfirmExpected`, `typedConfirmMatches`, `CONFIRM_TEXT_KEY`; `ActionMetadata`/`ActionDefinition` suman `confirmTyped` y `tone`. Una acción con `confirmTyped` se trata como confirmación aunque no traiga `confirm`. Sin `confirm_typed` ni `tone` nada cambia.
