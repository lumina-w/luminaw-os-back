# Roadmap: Blog Lúmina W

> Última actualización: 2026-10-02

Lo hecho y lo pendiente del blog. El detalle de cada cambio vive en
[`docs/CHANGELOG.md`](docs/CHANGELOG.md); aquí solo van las prioridades.

## Fase 1: MVP (hecha, septiembre 2026)

Meta: blog con comunidad, publicación curada y el diseño nuevo.

- [x] Posts en Markdown (escribir, editar, borrar) con aprobación de la admin
- [x] Cuentas: correo y contraseña verificados por Brevo, Google, GitHub, LinkedIn e invitaciones
- [x] Likes, guardados y compartir (WhatsApp, Facebook, X, LinkedIn, Instagram por el menú nativo)
- [x] Comentarios con hilos y respuestas
- [x] Perfiles públicos con follow y bio
- [x] Notificaciones dentro del blog
- [x] Búsqueda (⌘K y `/search`), categorías, feed RSS, sitemap, robots y suscripción a la newsletter
- [x] Moderación de comentarios (retención automática y cola en `/admin`) y límite de frecuencia en cada acción que escribe o envía correo
- [x] Panel de la admin: aprobar o devolver posts, destacado, invitaciones
- [x] Gestión de usuarios en `/admin/users`: buscar, suspender, reactivar y eliminar
- [x] Posts del sitio anterior (Astro) migrados, hoy importados desde `content/posts`
- [x] Subida de imágenes a Supabase Storage para portadas, cuerpo y fotos de perfil
- [x] Envío de la newsletter desde `/admin` (prueba, confirmación y protección contra reenvío)
- [x] Paginación en el home y las categorías
- [x] Política de privacidad y términos
- [x] Cambiar o restablecer la contraseña cierra las demás sesiones
- [x] Tests unitarios (vitest) en CI

## Fase 2: Idiomas, descubrimiento y calidad (hecha en gran parte, octubre 2026)

- [x] Español e inglés: rutas traducidas, textos, correos y notificaciones ([`docs/I18N.md`](docs/I18N.md))
- [x] Traducción automática de posts al publicarse, con reintento manual desde `/admin`
- [x] Página de productos (TerraCore y OKroot)
- [x] Google Analytics 4 con consentimiento de cookies, y atribución UTM hacia los productos
- [x] Banners y portadas reales para los posts migrados, con generador (`scripts/banners`)
- [x] Compresión y optimización de imágenes al subirlas (WebP, límites por dimensión)
- [x] Orden "popular" en las categorías
- [x] Auditoría de seguridad: CSP con nonce, cabeceras, verificación de origen, límites nuevos
- [x] Auditoría de SEO y GEO: metadata, hreflang, JSON-LD, `llms.txt`, robots para crawlers de IA
- [x] Auditoría de accesibilidad: saltar al contenido, menús con teclado, diálogo con foco atrapado

## Pendientes

Necesitan a la dueña (decisión o contenido):

- [ ] Revisar con asesoría legal el texto de la política de privacidad y los términos
- [ ] Decidir los cambios de contraste que alteran el diseño ([`docs/ACCESSIBILITY.md`](docs/ACCESSIBILITY.md))
- [ ] Lanzar el workflow `Release` con la versión 1.0.0 cuando el PR de preparación esté en `main` ([`docs/RELEASING.md`](docs/RELEASING.md))
- [ ] Definir el procedimiento de respaldo de la base (depende del plan de Supabase)
- [ ] Decidir si el blog será una PWA. Hoy no tiene manifest, service worker ni uso sin conexión, y el portafolio de wavival.dev dejó de presentarlo como PWA. La CSP ya permite `manifest-src` y `worker-src` sin que nada los use
- [ ] Texto legal frente al código: la política de privacidad no menciona la cookie `lang` (se guarda un año y no depende del consentimiento), llama "rol" al campo que en el esquema es `headline`, y no dice cuánto se conserva la IP (se guarda en `RateLimit.key` y se purga de forma probabilística un día después de vencer la ventana). Revisarlo junto con la asesoría legal
- [ ] Página de productos: el texto dice que TerraCore y OKroot "funcionan sin conexión" y que OKroot no exige registro. Verificarlo contra el código de cada producto antes de mantenerlo (el escáner de OKroot necesita servidor, ver `okroot-docs`)

Desarrollo:

- [ ] Posts relacionados por tags
- [ ] Eliminar la propia cuenta y cambiar el correo desde `/me`
- [ ] Reportar un comentario
- [ ] Borrar el archivo anterior de Storage al reemplazar una imagen
- [ ] Alojar las fuentes de Fontshare en el propio sitio
- [ ] Monitoreo de errores
- [ ] Línea base de rendimiento (activar `NEXT_PUBLIC_VERCEL_ANALYTICS` y Web Analytics en Vercel)
- [ ] Prueba de extremo a extremo automatizada en CI (hoy se corre a mano, ver [`docs/TESTING.md`](docs/TESTING.md))
- [ ] Riesgos de seguridad aceptados o pendientes ([`docs/SECURITY.md`](docs/SECURITY.md))
- [ ] Crear una página "Sobre" (hoy no existe; solo hay la tarjeta del autor en cada artículo y la página de productos)
- [ ] Quitar de la CSP `manifest-src` y `worker-src` si se decide no ser PWA, o añadir el manifest y el service worker si se decide serlo
- [ ] Documentar en `docs/ENVIRONMENT.md` las variables del generador de portadas (`CHROME_PATH`, `PLAYWRIGHT_BROWSERS_PATH`) y que `playwright-core` no es una dependencia del proyecto
- [ ] Aclarar en el Backlog que los videos propios (`<video>`) ya funcionan; lo pendiente son los embebidos de YouTube y Loom

## Fase 3: Automatización (diciembre 2026 en adelante)

Meta: reducir la fricción de publicar. Valentina publica 2 veces por semana con
poco esfuerzo.

- [ ] Generación de borradores con la API de Claude y n8n (T1 2027)
- [ ] Programación automática de publicaciones con n8n (T1 2027)
- [ ] Compartir en redes (X, LinkedIn) con n8n y Brevo (T1 2027)
- [ ] Panel de analítica con Vercel Analytics y datos propios (T1 2027)

## Fase 4: Monetización (opcional, T2 2027 en adelante)

Modelos posibles: patrocinio y niveles de pago, enlaces de afiliado, oferta de
consultoría y beneficios para quienes apoyan. Se decide cuando TerraCore tenga
clientes.

## Backlog

- [ ] Modo oscuro
- [ ] Votos en comentarios
- [ ] Hashtags
- [ ] Menciones `@` en comentarios
- [ ] Series o capítulos de posts
- [ ] Encuestas en posts
- [ ] Videos embebidos (YouTube, Loom)

## Riesgos

- **Poca participación tras el lanzamiento** (impacto alto): sembrar contenido y buscar comunidad.
- **Spam o toxicidad en comentarios** (impacto medio): solo comentan cuentas con sesión, hay retención automática, cola de la admin y límites de frecuencia.
- **Capacidad de Supabase** (impacto bajo): vigilar el uso y subir de plan si hace falta.
- **Problemas de OAuth, como la rotación de tokens** (impacto medio): probar con regularidad. Solo se aceptan correos verificados por el proveedor, y eso es lo que hace seguro `allowDangerousEmailAccountLinking`.

## Métricas a seguir

- Usuarios activos por semana
- Posts publicados por mes
- Comentarios por post
- Suscripciones a la newsletter
- Entrega de correos (Brevo)
- Velocidad de página (Vercel Analytics)
- Retención a 30 días
