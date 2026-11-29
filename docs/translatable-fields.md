# Campos traducibles

`@asteby/metacore-runtime-react` expone dos piezas para editar un texto en varios idiomas. El contrato del servidor no cambia: la metadata del modal proyecta `translation_fields`, `primary_locale` y `locales`, y el guardado acepta `_translation_patches`.

## TranslatableField

Envuelve cualquier campo de texto traducible. Pinta la etiqueta a la izquierda y un `SegmentedControl` de `@asteby/metacore-ui` a su derecha. El selector es un `radiogroup` con una sola parada de Tab; las flechas, Inicio y Fin mueven y seleccionan. Con menos de dos idiomas solo pinta la etiqueta.

| Prop | Uso |
|---|---|
| `label` | Contenido de la etiqueta (lo pinta quien llama) |
| `locales`, `locale`, `onLocaleChange` | Idiomas y selección |
| `localeLabel` | Nombre accesible del selector |
| `formatLocale` | Texto visible de cada idioma (por defecto el código en mayúsculas) |
| `children` | El control del idioma elegido |

## useTranslationDrafts

```ts
const drafts = useTranslationDrafts({
  primaryLocale, locales,
  fields: meta.translation_fields,
  translations: record?.translations,
})
```

El idioma fuente sigue en los valores normales del formulario. Los demás viven como borrador por campo e idioma y sobreviven al alternar.

- `isTranslatable(field)`, `locale(field)`, `setLocale(field, code)`.
- `read(field, code)` devuelve el borrador o el valor guardado; una traducción ausente abre vacía.
- `write(field, code, text)` crea el parche: sin cambios se omite, vaciar una traducción guardada produce `value: null` (borrar) y cambiarla produce `expected` + `value` (compare-and-set).
- `patches` va en `payload._translation_patches`; `reset()` limpia al abrir.
- `routeErrors(errors)` reubica errores de validación y salta al idioma al que pertenecen: `campo` es el idioma fuente; `translations.<idioma>.<campo>` y `_translation_patches.<i>.*` son del idioma secundario.
- `handleConflict(err)` reconoce un `translation_conflict` (cuerpo con `code`/`error`, `field`, `locale` y opcionalmente `current`, también bajo `error`, `details`, `data` o `meta`). Salta al campo e idioma, conserva el texto del operador y, si el servidor informa `current`, conserva ese valor como base de `expected` por campo e idioma (también si el operador vuelve a editar) y lo muestra en el mensaje, de modo que el siguiente guardado sea una sobrescritura explícita. Devuelve el conflicto o `null`.

## Dónde está cableado

`DynamicRecordDialog` (crear y editar) usa ambos. `GenericActionModal` y `WizardActionModal` no: pintan sus campos con `renderField`, no con el `EditField` del diálogo de registros, y sus metadatos de acción no declaran `translation_fields` ni el destino recibe `_translation_patches` (ese parche es del contrato de crear/editar un registro). Un formulario propio con campos traducibles usa el hook y el componente directamente, y envía `drafts.patches` al endpoint de crear o editar.

## Supuesto a confirmar

El cuerpo exacto del 409 `translation_conflict` no está fijado en el kernel de este checkout; el lector es tolerante con las formas anteriores. Si el kernel adopta otra, solo cambia `parseTranslationConflict`.
