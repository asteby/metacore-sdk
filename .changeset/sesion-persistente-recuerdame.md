---
'@asteby/metacore-auth': minor
---

Sesion persistente ("Recuerdame"), aditivo y opt-in.

- `createSessionManager` + `createCookieRefresher` (`@asteby/metacore-auth/session`): refresh silencioso ANTES de caducar, un solo refresh en vuelo por navegador (Web Locks + BroadcastChannel entre pestanas y ventanas PWA), reintento con jitter ante conflicto de rotacion, y solo un 401 definitivo del refresh cierra la sesion (un fallo de red o un 5xx no).
- `createApiClient({ refreshToken })`: ante un 401 intenta el refresh y repite la peticion UNA vez; `onUnauthorized` solo corre si no hay token nuevo. Sin la opcion, el comportamiento no cambia.
- `SignInPage` acepta `rememberMe` (casilla shadcn de `@asteby/metacore-ui`; el valor viaja como `remember`). Apagado por defecto.
- `SessionsPanel` + `createSessionsApi`: lista de dispositivos con cerrar uno o todos los demas (textos por `labels`, espanol por defecto).
- `SignOutDialog` acepta `onServerSignOut` para revocar la sesion del servidor al cerrar sesion.
- `SessionManager.stop()` (idempotente): tras cerrar sesion ningun timer, evento ni refresh en vuelo puede volver a autenticar; `ensureFresh`/`refreshNow` no hacen nada sin token local. `SignOutDialog` acepta `sessionManager` y lo detiene antes de salir.
- `createCookieRefresher({ timeoutMs })` (8 s por defecto, menor que la gracia del servidor; no cuelga el Web Lock), backoff tras errores transitorios y el bearer legado solo se envia si no trae `sid`.
- `SessionsPanel` accesible (estado con `role=status`, error con `role=alert`, boton con `aria-label` del dispositivo).
- El peer `@asteby/metacore-ui` se publica como `>=2.40.0 <3`.
- El refresher envia `X-Requested-With` (fuerza preflight CORS: proteccion CSRF de la cookie) y un 4xx no reintentable (distinto de 409/429) con el token ya caducado termina la sesion en vez de dejar la app rota.
- Un contador de generacion en el manager: tras `stop()`+`start()` (otro usuario inicia sesion) un refresh anterior no puede escribir su respuesta ni se reutiliza su promesa en vuelo. Los codigos `bad_origin`/`bad_request` del refresh (error de configuracion) nunca cierran la sesion. `runSignOut` exportado (orden: stop, servidor, reset).
- Sesion SOLO a peticion: `SignInPage` envia `session: true` en los valores y se exporta `SESSION_REQUEST_HEADERS` (`X-Metacore-Session: 1`); un cliente que no lo envia conserva el token largo de siempre. Timeout del refresh 8 s (< gracia del servidor de 60 s) y primer reintento inmediato antes del backoff. `sessions-panel` usa `unwrapResponse` (gate `.data.data`).
