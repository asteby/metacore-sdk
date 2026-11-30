# @asteby/metacore-pwa

## 0.9.9

### Patch Changes

- Updated dependencies [52793aa]
  - @asteby/metacore-notifications@42.4.0

## 0.9.8

### Patch Changes

- Updated dependencies [d83f7bc]
  - @asteby/metacore-notifications@42.3.0

## 0.9.7

### Patch Changes

- 5dae350: Postbuild fix-dist-esm-imports: los imports relativos de dist/ llevan extension (.js) para que Node ESM los resuelva; i18n importa sus JSON con `with { type: 'json' }`.
- Updated dependencies [5dae350]
  - @asteby/metacore-notifications@42.2.2

## 0.9.6

### Patch Changes

- Updated dependencies [3a77028]
  - @asteby/metacore-notifications@42.2.1

## 0.9.5

### Patch Changes

- Updated dependencies [732ca08]
  - @asteby/metacore-notifications@42.2.0

## 0.9.4

### Patch Changes

- Updated dependencies [4c1e9ff]
  - @asteby/metacore-notifications@42.1.0

## 0.9.3

### Patch Changes

- @asteby/metacore-notifications@42.0.0

## 0.9.2

### Patch Changes

- 03f96be: El estado de conexión ya no ignora los fallos de los primeros segundos tras cargar la página: solo tras volver de segundo plano. Abrir la app con el servidor caído sí avisa.

## 0.9.1

### Patch Changes

- 4351055: `attachConnectionReporter` acepta una `AxiosInstance` tal cual: el cliente es genérico en la respuesta y el rechazo se tipa como en axios (`any`). Exporta el tipo `ConnectionReporterClient`.

  Nueva subruta `@asteby/metacore-pwa/connection` con el estado de conexión sin el provider (que importa `virtual:pwa-register/react`): el cliente HTTP puede usar `attachConnectionReporter` sin romper pruebas ni builds sin el plugin PWA.

## 0.9.0

### Minor Changes

- 8a83c3b: Estado de conexión profesional: `OfflineIndicator` pasa a ser una pastilla discreta que avisa «Sin internet», «Sin conexión con el servidor» (solo si la caída dura más de 6 s, comprobada en silencio con reintentos espaciados) y «Conexión restablecida». Los fallos con la pestaña oculta o recién recuperada no cuentan. Nuevos `attachConnectionReporter(api)`, `onConnectionRestored(cb)`, `configureConnectionProbe`, `useConnectionState`, `reportNetworkError` y `reportReachable`. `PWAProvider` acepta `connectionToasts={false}` para no duplicar avisos.

## 0.8.0

### Minor Changes

- 47d97d9: `PWAProvider` acepta `offlineReadyToast` (`false` silencia el aviso «App lista para funcionar sin conexión»; una función lo sustituye). `PWAUpdatePrompt` acepta `enabled` (desactiva el toast de actualización) y `renderToast` (presentación propia con textos, duración y acciones `update`/`dismiss`; se sigue retirando con `toastId` mientras hay un modal abierto).

### Patch Changes

- Updated dependencies [47d97d9]
  - @asteby/metacore-notifications@41.0.0

## 0.7.4

### Patch Changes

- @asteby/metacore-notifications@40.0.0

## 0.7.3

### Patch Changes

- @asteby/metacore-notifications@39.0.0

## 0.7.2

### Patch Changes

- Updated dependencies [8422cad]
  - @asteby/metacore-notifications@38.2.0

## 0.7.1

### Patch Changes

- Updated dependencies [1402a18]
  - @asteby/metacore-notifications@38.1.0

## 0.7.0

### Minor Changes

- 10c651f: Política de actualización compartida y opt-in para el service worker. Nuevo `updateStrategy: 'auto' | 'prompt'` en `PWAProvider` (default `'auto'`: sin ningún cambio de comportamiento), con `autoApplyAfterMs`, `staleAutoApplyAfterMs`, `dismissTtlMs`, `isSafeToApply` y `versionCheck`. En `'prompt'` nunca se recarga sin aceptación del usuario salvo que se configure auto-aplicación (por defecto nunca) y solo en un momento seguro (sin modal, sin formulario a medias, pestaña oculta o inactiva); una sola recarga tras `SKIP_WAITING` -> `controllerchange`. Nuevos exports: `decideUpdate`, `isSafeSnapshot`, `createUpdateController`, `useServiceWorkerUpdate` y tipos. Reemplaza los `ReloadPrompt` locales de cada app. Garantía anti-bucle: máximo un intento de recarga por `acceptedTtlMs` y por worker en espera (un `SKIP_WAITING` ignorado vuelve al aviso, el clic explícito reintenta); un worker en espera distinto reinicia antigüedad y descarte; un `<input type=file>` con archivos cuenta como edición en curso. Script `test` y `vitest` como devDependency.

## 0.6.15

### Patch Changes

- @asteby/metacore-notifications@38.0.0

## 0.6.14

### Patch Changes

- @asteby/metacore-notifications@37.0.0

## 0.6.13

### Patch Changes

- 4371f2c: Auditoría Ronda D: los avisos persistentes (Instalar App, Actualización, permiso de notificaciones) ya no se quedan encima de los diálogos abiertos ni tapan sus campos y botones. Se retiran mientras hay un diálogo abierto y vuelven al cerrarlo (si el usuario no los descartó). Nuevos exports: `useModalOpen`, `hasOpenModal`.
  - @asteby/metacore-notifications@36.0.0

## 0.6.12

### Patch Changes

- @asteby/metacore-notifications@35.0.0

## 0.6.11

### Patch Changes

- @asteby/metacore-notifications@34.0.0

## 0.6.10

### Patch Changes

- @asteby/metacore-notifications@33.0.0

## 0.6.9

### Patch Changes

- @asteby/metacore-notifications@32.0.0

## 0.6.8

### Patch Changes

- @asteby/metacore-notifications@31.0.0

## 0.6.7

### Patch Changes

- @asteby/metacore-notifications@30.0.0

## 0.6.6

### Patch Changes

- @asteby/metacore-notifications@29.0.0

## 0.6.5

### Patch Changes

- Updated dependencies [a90d909]
  - @asteby/metacore-notifications@28.0.1

## 0.6.4

### Patch Changes

- @asteby/metacore-notifications@28.0.0

## 0.6.3

### Patch Changes

- @asteby/metacore-notifications@27.0.0

## 0.6.2

### Patch Changes

- 17d2328: Coalesce system prompts (stable toast ids), honor "Ahora no" with a long snooze, run toast actions before dismiss to avoid SSE races, and dispatch the push-permission event at most once per page load.
- Updated dependencies [17d2328]
  - @asteby/metacore-notifications@26.0.1

## 0.6.1

### Patch Changes

- @asteby/metacore-notifications@26.0.0

## 0.6.0

### Minor Changes

- 9023aa9: `PWAInstallPrompt`, `PWAUpdatePrompt` y `NotificationPermissionPrompt` ahora se
  renderizan a través del toast unificado de `@asteby/metacore-notifications`
  (misma tarjeta que la campana/WS/SSE, con soporte nativo de botones de
  acción/cancelar) en lugar de un banner fijo propio. Esto evita que varios
  banners (permiso de notificaciones, actualización disponible, instalar app)
  se amontonen en distintas esquinas de la pantalla al mismo tiempo.

  Breaking: se eliminaron las props `ButtonComponent` y `className` de
  `InstallPromptProps` y `UpdatePromptProps` (el estilo del botón ahora lo
  define el toast unificado, no el host). Usa `messages` para personalizar los
  textos.

## 0.5.1

### Patch Changes

- 5332e90: Make Web Push subscription robust and self-healing.
  - `subscribe()` now drops a stale/rotated subscription whose `applicationServerKey` doesn't match (or legacy gcm_sender_id subs) before re-subscribing, fixing the intermittent "Error al activar notificaciones push" on return.
  - It always re-POSTs to the backend so an expired/deactivated subscription is reactivated.
  - `PWAProvider` re-validates the subscription when the app regains focus / becomes visible (subscriptions silently expire after hours idle — push stopped arriving until a full reload; now it recovers on return).
  - New `subscribe({ silent, allowPrompt })` options; auto/background paths run silently and never prompt unexpectedly.

## 0.5.0

### Minor Changes

- ebc1961: PWAProvider now auto-subscribes to Web Push once notification permission is granted (new `autoSubscribeOnGranted` prop, default `true`).

  Previously, having notification permission was not enough: nothing created the `PushSubscription`, so the server had nothing to send to and background/mobile push silently never arrived (apps had to wire `subscribeToPush()` themselves, which was easy to miss). The provider now subscribes on mount when permission is already granted, and watches for a later grant, so every consumer gets working push by default. Set `autoSubscribeOnGranted={false}` to manage subscription manually.

## 0.4.1

### Patch Changes

- f5cebe4: Fix PWA "Actualizar" button doing nothing in autoUpdate SW setups.

  When the SW uses `skipWaiting + clientsClaim` (autoUpdate), there is no waiting
  worker at the moment the user clicks "Actualizar" — the new build is already
  active. `updateServiceWorker(true)` posts SKIP_WAITING to a non-existent waiting
  worker and returns without effect.

  `updateApp` now schedules a `window.location.reload()` 400 ms after calling
  `updateServiceWorker(true)`. This covers both strategies:
  - **autoUpdate**: SW already active → reload immediately picks up the new build.
  - **prompt**: SKIP_WAITING fires controllerchange → existing reload handler runs
    first; the setTimeout is a harmless no-op in that case.

## 0.4.0

### Minor Changes

- 5f864d9: PWAProvider: detect new service-worker builds even when `virtual:pwa-register/react`
  is aliased to a no-op stub (e.g. module-federation hosts). An independent effect
  polls the live `navigator.serviceWorker.ready` registration on an interval AND on
  every tab focus/visibility regain, so a new deploy is picked up automatically (the
  SW self-activates → `controllerchange` → reload) instead of the user being stuck on
  the stale build until a manual hard reload / cache clear.

## 0.3.1

### Patch Changes

- 7e0a497: Drop the `metacorePWA` Vite-plugin re-export from the package root.

  Re-exporting `./vite-plugin` from the main entry pulled `vite-plugin-pwa` (Node-only — uses `module.createRequire`) into every consumer's browser bundle. Apps that imported `@asteby/metacore-pwa` for `<PWAProvider>` or `<PWAUpdatePrompt>` crashed at runtime with `(0 , import_browser_external_module.createRequire) is not a function`.

  The plugin already lives at `@asteby/metacore-pwa/vite-plugin`. Apps that wire it in `vite.config.ts` should import the sub-export directly:

  ```ts
  import { metacorePWA } from "@asteby/metacore-pwa/vite-plugin";
  ```

- d29daaf: Treat a 404 on `/push/public-key` as a no-op instead of an error.

  Push notifications are opt-in on the kernel — gated by `EnablePush` (which itself requires VAPID keys). Apps that boot without VAPID got a noisy `Failed to initialize push service: AxiosError 404` console error on every page load. The init handler now swallows 404s silently (the deployment intentionally has no push) and surfaces every other error class so misconfigured keys still show up.

## 0.3.0

### Minor Changes

- e23eede: Publicación inicial a npm del ecosistema metacore.

  Propaga los 13 paquetes del SDK al registry público para que las host applications consumidoras migren de `file:` a semver y Renovate pueda propagar updates.

## 0.2.0

### Minor Changes

- 6d243b0: Initial release of the metacore frontend ecosystem.

  11 packages extracted from host application frontends into a publishable monorepo with auto-propagation via Changesets + Renovate.
