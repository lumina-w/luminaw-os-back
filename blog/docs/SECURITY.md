# Seguridad

> Última actualización: 2026-12-04

Mecanismos de seguridad del blog, dónde viven en el código y qué riesgos están
aceptados o pendientes. Las reglas cortas que debe respetar un agente están en
la sección *Seguridad* de [`CLAUDE.md`](../CLAUDE.md).

## Permisos y sesión

- Los permisos (admin, autoría) se leen de la base con `getCurrentUser()`
  (`src/lib/session.ts`), nunca del JWT. Devuelve null para una cuenta
  suspendida y para un token cuya versión de sesión (`sv`) ya no coincide con
  `User.sessionVersion`. Quien agregue otra forma de leer la sesión debe pasar por
  esa función.
- Cambiar o restablecer la contraseña sube `sessionVersion` y cierra todas las
  sesiones ([`ARCHITECTURE.md`](ARCHITECTURE.md#autenticación)).
- Las acciones de la admin (`src/app/admin/actions.ts`) llaman a
  `requireAdminAction()`. Nunca se actúa sobre la cuenta de `ADMIN_EMAIL` desde el
  panel de usuarios.

## Contenido de usuarios

- **Markdown de los posts.** Pasa por `rehype-sanitize` (`MarkdownBody`) con un
  schema que solo agrega `video` y `source`. No se agrega
  `dangerouslySetInnerHTML` ni se amplía el schema sin motivo. Los comentarios no
  admiten HTML.
- **Excepción:** `JsonLd` (datos estructurados) usa `dangerouslySetInnerHTML`
  porque un `<script>` necesita su contenido literal. Escapa `<` porque incluye
  texto de usuarios.
- **Autores en consultas.** Nunca incluyas `author: true` a secas en una
  consulta que llegue a un client component o a una respuesta HTTP: el `User`
  completo trae `email` y `passwordHash`. Usa `publicAuthorSelect`
  (`src/lib/db.ts`).
- **Comentarios.** Pasan por `moderateComment` (`src/lib/moderation.ts`). Uno
  retenido solo lo ven su autora y la admin, y no se responde a él.

## Tokens y OAuth

- Los tokens de verificación, reset e invitación se guardan hasheados (SHA-256);
  el token plano solo viaja en el link (`src/lib/tokens.ts`). El código para crear
  contraseña se hashea junto con el correo.
- Un OAuth solo entra si el proveedor confirma el correo como verificado (`signIn`
  en `src/lib/auth.ts`). Eso es lo que hace seguro
  `allowDangerousEmailAccountLinking`.
- Contraseñas: bcrypt, mínimo 10 caracteres, máximo 72 bytes.

## Límites de frecuencia

Toda acción que envíe correo, acepte credenciales o escriba contenido pasa por el
limitador (`src/lib/rate-limit.ts`, tabla `RateLimit`; los límites están en
`LIMITS`). Una ruta o server action nueva de ese tipo debe usarlo:
`rateLimitedResponse` en API routes y `checkRateLimits` en server actions, con
`rulesFor`.

Cada llamada es una sentencia SQL atómica (ventana fija). Al pasarse, la API
responde `429` con `Retry-After`, y las pantallas muestran "Demasiados intentos.
Vuelve a intentarlo en N minutos."

| Acción (`LIMITS`) | Límite | Por | `failClosed` |
|---|---|---|---|
| `register` | 15 por hora; 3 por hora | IP; correo (no aplica con invitación) | sí |
| `resendVerification` | 10 por hora; 3 por hora | IP; correo | sí |
| `forgotPassword` | 10 por hora; 3 por hora | IP; correo | sí |
| `verifyEmail` | 20 por hora; 10 por hora | IP; correo | sí |
| `resetPassword` | 10 por hora | IP | sí |
| `login` | 30 por 15 minutos | IP | sí |
| `changePassword` | 10 por hora | cuenta | sí |
| `sendPasswordCode` | 3 por hora | cuenta | sí |
| `updateProfile` | 20 por hora | cuenta | no |
| `newsletter` (suscripción) | 5 por hora | IP | no |
| `search` | 120 por minuto | IP | no |
| `comment` | 10 por hora | cuenta | no |
| `like` | 60 por hora | cuenta | no |
| `favorite` | 30 por hora | cuenta | no |
| `follow` | 30 por hora | cuenta | no |
| `post` (crear y editar) | 20 por hora | cuenta | no |
| `remove` (DELETE de posts, comentarios, likes, guardados y follows) | 60 por hora | cuenta | no |
| `upload` | 30 por hora | cuenta | no |
| `newsletterSend` (pruebas y envíos de la admin) | 5 por hora | cuenta | no |
| `retranslate` (cada una gasta la API de Anthropic) | 10 por hora | cuenta | no |

El login tiene además el bloqueo de 15 minutos por cuenta tras 5 fallos.

**`failClosed`.** Si la base del limitador no responde, las acciones marcadas
bloquean en vez de dejar pasar: un atacante que tumbe la tabla no debe ganar
intentos infinitos sobre credenciales o tokens. Las demás siguen abiertas
(fail-open): un fallo del limitador no puede tumbar el sitio, y el error se
registra.

**`clientIp`.** La IP sale de `x-forwarded-for` (que en Vercel pone la
plataforma) o de `x-real-ip`, y solo se acepta si de verdad es una IP. Sin IP
válida no se usa un cubo global compartido (una sola conexión agotaría el límite
de todas): se agrupa por una huella corta de `user-agent` y `accept-language`.
Rotar el user-agent evade el límite, pero solo importa cuando falta la IP, algo
que en producción (Vercel) no ocurre.

Para limpiar un límite en desarrollo: `DELETE FROM "RateLimit";`.

## Cabeceras de seguridad y CSP

La fuente es `src/lib/security-headers.ts`, compartida por `next.config.ts`, el
middleware y los tests.

- **Cabeceras fijas** en todas las rutas: `Strict-Transport-Security` (2 años,
  sin `preload`), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
  `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy` (cámara,
  micrófono, geolocalización, pagos y USB desactivados) y
  `Cross-Origin-Opener-Policy: same-origin`. `X-Powered-By` está desactivado.
- **Rutas `/api/*`:** CSP cerrada (`default-src 'none'`) y
  `Cache-Control: private, no-store`, porque las respuestas dependen de la
  sesión.
- **`/api/docs` (Swagger UI, admin only):** its own CSP, `API_DOCS_CSP`, which
  replaces the locked one: `script-src 'self'` with no inline scripts and no CDN
  (the assets are served from `swagger-ui-dist` by `/api/docs/assets/{file}`,
  an allow-list of three files), `style-src 'self' 'unsafe-inline'`,
  `img-src 'self' data:` and `connect-src 'self'`. The page, the document and
  the assets answer `404` to anyone but the admin ([API](API.md#openapi-reference-developers-only)).
- **Páginas:** el middleware (`src/middleware.ts`) genera un nonce por request y
  pone la CSP. `script-src` usa el nonce más `'strict-dynamic'`, sin
  `'unsafe-inline'`: el layout es `force-dynamic`, así que cada request puede
  llevar su nonce. `style-src` conserva `'unsafe-inline'` (React pinta atributos
  `style` y Next inyecta estilos). `img-src` y `media-src` aceptan `https:`
  porque el Markdown de un post admite imágenes y video de cualquier dominio
  https. En `next dev` se agrega `'unsafe-eval'` y en los previews de Vercel el
  host `vercel.live`.

### Agregar un script de terceros

No agregues un script de terceros fuera del flujo de consentimiento
(`CookieConsent`, [`ARCHITECTURE.md`](ARCHITECTURE.md#analítica-y-cookies)).
Si hace falta uno nuevo:

1. Cárgalo desde un componente que respete el consentimiento, no desde el
   `<head>`.
2. Agrega su host a `script-src` (respaldo para navegadores sin
   `strict-dynamic`) y a `connect-src`, `img-src` o `frame-src` si los usa, en
   `buildCsp` de `src/lib/security-headers.ts`.
3. Actualiza `src/lib/security-headers.test.ts` y esta página.
4. Si la política de privacidad cambia, actualiza `legal.ts` en los dos idiomas.

## Verificación de origen

`src/lib/api.ts` define `rejectCrossOrigin`, que va al inicio de todo
POST, PATCH y DELETE de `/api`, excepto `/api/auth/*` (NextAuth trae su propio
token CSRF y sus callbacks de OAuth llegan del proveedor). Falla cerrado: si
`Origin` existe y no es el de este sitio (también `Origin: null`), o si
`Sec-Fetch-Site` dice que no es del mismo origen, responde `403`. Sin ninguna de
las dos cabeceras (curl, servidores) no hay navegador de por medio y pasa: la
sesión sigue siendo obligatoria. Ninguna ruta del blog acepta peticiones de otros
sitios: no hay webhooks ni API pública de escritura. Las server actions las
protege Next.

## Subida de imágenes

Toda subida pasa por `POST /api/upload`: exige sesión, limita frecuencia y
verifica el tipo por los bytes (`detectImageType`, `src/lib/image-type.ts`),
nunca por la extensión ni el `Content-Type`. Solo JPG, PNG, WebP y GIF: un SVG
puede llevar scripts. La service role key solo se usa en `src/lib/storage.ts`,
en el servidor. La foto de perfil solo puede ser una imagen que la cuenta subió
por esa ruta (`isOwnAvatarUrl`).

## Newsletter

El HTML de un correo escapa todo texto de usuario y solo pinta portadas `https`
(`src/lib/newsletter.ts`). Brevo exige el enlace de baja (`{{ unsubscribe }}`).

## Traducción automática

`src/lib/translate.ts` manda el contenido de un post publicado a la API de
Anthropic con `ANTHROPIC_API_KEY` (solo en el servidor). El contenido va como
datos, nunca como instrucciones, y la respuesta se valida y se recorta a los
límites de un post. El Markdown traducido pasa por el mismo `rehype-sanitize` al
mostrarse. La política de privacidad lo declara.

## Analítica y consentimiento

Google Analytics 4 no se carga hasta que la persona acepta las cookies
(`CookieConsent`). Sin `NEXT_PUBLIC_GA_MEASUREMENT_ID` no hay GA4 ni aviso.

## Secretos y variables

Los secretos viven en `.env.local` (no versionado) y en las variables de entorno
de Vercel. `.env.local.example` documenta las variables sin valores reales. La
lista y el origen de cada una están en [`ENVIRONMENT.md`](ENVIRONMENT.md).
`SUPABASE_SERVICE_ROLE_KEY` y `ANTHROPIC_API_KEY` son de servidor: nunca van en
una variable `NEXT_PUBLIC_*`. El CI corre `gitleaks` en cada PR.

## Dependencias

- `npm audit --omit=dev` da 0 vulnerabilidades (revisado el 2026-10-01).
- `package.json` fija dos `overrides` para lograrlo: `postcss` `^8.5.28` dentro de
  `next` y `deepmerge-ts` `^8.0.0` (llega por `prisma`), porque las copias que
  traían esas dependencias tenían avisos de seguridad.
- Queda una advisory moderada (`GHSA-82fw-gwwq-j7x9`, en `@vitest/mocker`) que
  afecta solo a desarrollo, por `vitest`. Arreglarla exige subir a vitest 5, un
  cambio mayor; no llega a producción.
- `swagger-ui-dist` (runtime) only serves the admin's API reference. Its
  `@scarf/scarf` install telemetry is off through `scarfSettings.enabled: false`
  in `package.json`.

## Riesgos aceptados y pendientes

**Aceptado: el login revela si una cuenta existe tras 5 fallos.** Después de 5
intentos fallidos el login responde con el aviso de bloqueo (`LOCKED`) solo si la
cuenta existe, así que distingue una cuenta existente de una inexistente. Se
aceptó por usabilidad (quien se equivoca necesita saber que debe esperar). El
riesgo se acota con el límite por IP de 30 intentos cada 15 minutos.

**Pendiente: `secrets: inherit` hacia workflows con tag mutable.** `claude.yml` pasa
todos los secretos (`secrets: inherit`) al workflow de `lumina-w/agents`
referenciado por el tag mutable `@v4`. `automerge-dev.yml` también usa
`secrets: inherit`, pero hacia `lumina-w/engineering-standards` fijado al tag
inmutable `v0.12.0`. No se cambió porque los
workflows compartidos son idénticos en los ocho repos de Lúmina W y viven fuera de
este repositorio. Fijar un commit exacto o pasar solo los secretos necesarios
requiere coordinarlo en los ocho repos.

**Pendiente: `claude.yml` sin `permissions:` a nivel de workflow.** Los permisos
se declaran solo en el job que llama al workflow compartido. Un job nuevo en ese
archivo heredaría los permisos por defecto del repositorio.

**Aceptado: `release.yml` escribe contenidos.** El job tiene `contents: write` para
crear el tag y el release. Solo corre por `workflow_dispatch` (quien tenga permiso de
escritura en el repo), no usa secretos ni un token personal, las entradas pasan por
`env:` y no se crea nada si una comprobación falla.

**Aceptado: sin verificación de origen propia en NextAuth.** `rejectCrossOrigin`
excluye `/api/auth/*`: NextAuth tiene su propio CSRF (token en cookie y en el
cuerpo) y sus callbacks de OAuth llegan del proveedor.

## Reportar una vulnerabilidad

El repositorio no define una política de divulgación propia. Escribe a
contact@luminaw.co, sin abrir un issue público ni publicar el detalle antes de
que se corrija.
