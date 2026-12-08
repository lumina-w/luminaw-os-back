# Data model: OKroot

Última actualización: 2026-12-07

Fuente: `okroot-back/apps/*/models.py`, `okroot-front/src/shared/db/db.ts`, `okroot-page/src/components/Waitlist.astro`, `okroot-page/supabase/leads.sql`. Auditoría del 2026-12-07: sin cambios en modelos, migraciones ni esquema Dexie (versión 5) desde el 2026-11-28; cambia solo el destino de la waitlist de la landing.

## Backend (PostgreSQL, Django)

### users

**User** (`AUTH_USER_MODEL = users.User`, login por `email`)

| Campo | Tipo | Notas |
|---|---|---|
| email | Email, único | USERNAME_FIELD |
| name | Char(150) | requerido |
| avatar_url | Text, vacío por defecto | nuevo (`users/0008`) |
| is_celiaca, is_diabetica, is_lactosa | Bool | condiciones |
| fit_goal | Char | `none`, `reduce_fat`, `build_muscle`, `maintain` |
| weight_kg, height_cm | Float, null | entradas TDEE |
| birth_date | Date, null | nuevo (`users/0009`) |
| age | Int, null | |
| activity_level | Char | `sedentary`, `light`, `moderate`, `active`, `very_active` |
| tdee_kcal, daily_calorie_target | Int, null | calculados |
| is_pro | Bool | espejo de la suscripción |
| prefer_local_ingredients | Bool | |
| is_active, is_staff, is_email_verified, onboarding_complete | Bool | |
| deletion_requested_at | DateTime, null | borrado de cuenta solicitado; la purga ocurre `ACCOUNT_DELETION_GRACE_DAYS` (30 por defecto) después; iniciar sesión antes la cancela (`users/0007`) |
| date_joined | DateTime | |

**UserTrigger**: user (FK, `triggers`), ingredient_name, condition (`celiac`, `diabetes`, `lactose`), confirmed, notes, created_at. Único `(user, ingredient_name, condition)`.

**SocialAccount** (`users/0006`): user (FK, `social_accounts`), provider (`apple`), subject, refresh_token_encrypted (cifrado en reposo, `apps/users/crypto.py`; solo para revocar el permiso al borrar la cuenta), created_at. Únicos `(provider, subject)` y `(user, provider)`. Los usuarios de Apple se buscan por `sub` y solo la primera vez por email.

### scanner

**ScanEntry**: user (FK, `scan_entries`), product_name, brand, verdict (`ok`, `caution`, `no`, `needs_complement`, `unknown`), analysis_text, thumbnail_url, risk_level (`safe`, `trace_risk`, `contains`, `needs_complement`, `unknown`), unreadable_reason (`blurry`, `low_resolution`, `poor_lighting`, `glare`, `cropped_text`, `no_ingredients_list`, null), cross_contamination_warning, triggered_conditions (JSON), condition_evaluations (JSON; `[{condition, state, detail}]`), hidden_ingredients (JSON), ingredient_details (JSON; `[{ingredient, condition, why, detected_as}]`), suggested_complements (JSON), complement_details (JSON; `[{complement, why}]`), macros (JSON null; claves `serving`, `kcal`, `protein_g`, `carbs_g`, `fat_g`, `fiber_g`, `sugars_g`), tokens_used, idempotency_key (UUID único null), synced_at, created_at.

### diary

| Modelo | Campos | Restricciones |
|---|---|---|
| DayLog | user, date; totales calculados (calorías, proteína, carbs, grasa, fibra) | único `(user, date)` |
| MealEntry | day_log (FK, `entries`), meal_type (`breakfast`, `lunch`, `dinner`, `snack`), food_name, quantity, unit, estimated_calories, protein_g, carbs_g, fat_g, fiber_g, recipe (FK null a Recipe), notes, idempotency_key, synced_at | |
| DailyHealthLog | user, date, skin_status (`clear`, `mild`, `moderate`, `severe`), glucose_mg_dl, energy_level (1 a 5), notes, created_at, updated_at | único `(user, date)` |

### recipes

| Modelo | Campos | Restricciones |
|---|---|---|
| Recipe | name, description, meal_type, prep_time_min, difficulty (`easy`, `medium`), calories, protein_g, carbs_g, fat_g, fiber_g, is_sin_tacc, is_sin_lactosa, is_sin_azucar, is_bajo_ig, ingredients (JSON), steps (JSON), image_url, is_published, requires_specialty_ingredients, created_at | `clean()`: almuerzo/cena >= 35 g proteína y >= 5 g fibra; desayuno >= 20 g proteína; snack >= 10 g proteína y <= 250 kcal; siempre sin TACC, sin lactosa, sin azúcar |
| RecipeFavorite | user (`favorites`), recipe (`favorited_by`), idempotency_key, synced_at | único `(user, recipe)` |
| ShoppingListItem | user, name, quantity (> 0), unit, category (`granos`, `proteinas`, `verduras`, `frutas`, `lacteos`, `condimentos`, `bebidas`, `snacks`, `otros`), is_rotative, rotation_index, bought, idempotency_key (obligatorio), created_at, updated_at | único `(user, idempotency_key)`; rotación 100 % en el cliente |

### insights

**WaterLog**: user, date, glasses. Único `(user, date)`. Meta fija de 8 vasos (`goal_reached`, `percentage`).

### market

| Modelo (tabla) | Campos |
|---|---|
| BaseFood (`market_base_food`) | name (único), category (`protein`, `vegetable`, `grain`, `dairy`, `fruit`, `other`), default_unit, is_sin_tacc, is_sin_lactosa, is_sin_azucar, is_bajo_ig, is_active, created_at |
| WeeklyMarket (`market_weekly_market`) | user, week_start, generated_at; único `(user, week_start)` |
| MarketItem (`market_item`) | market (FK, `items`), base_food (FK null), name, quantity, unit, source (`base`, `favorite`, `diary`, `custom`), is_purchased, created_at |

### payments

**Subscription** (OneToOne con User, `subscription`): plan (`free`, `pro`), status (`active`, `cancelled`, `expired`), current_period_start, current_period_end, payment_method (solo `stripe`; `mercadopago` se eliminó en `payments/0003`), scans_used, scans_period_start, external_subscription_id (indexado, dedupe de webhooks), created_at, updated_at. Propiedad `is_pro` = plan pro y status activo.

Constantes (`apps/payments/constants.py`): `PRO_PERIOD_DAYS = 30`, `FREE_MONTHLY_SCAN_LIMIT = 30` por mes calendario UTC, Stripe en USD (`STRIPE_CURRENCY`). Precio por env: `PRO_PRICE_USD` (default 4.99); `PRO_PRICE_ARS` ya no existe en el repo.

### sync

**PendingOperation** (log de auditoría, sin payload): user, idempotency_key (único), operation_type (`scan`, `meal`, `favorite`, `shopping`), endpoint, status (`synced`, `failed`), result_id, error, created_at, synced_at.

### Migraciones

| App | Archivos |
|---|---|
| users | 0001, 0002_usertrigger, 0003, 0004_alter_usertrigger_condition, 0004_merge_leaves, 0005, 0006_socialaccount, 0007_account_deletion, 0008_user_avatar_url, 0009_user_birth_date |
| scanner | 0001 a 0009 (0008 `ingredient_details`, 0009 `condition_and_complement_details`) |
| diary | 0001, 0002_dailyhealthlog, 0002_rename_macro_fields_add_recipe, 0003, 0005, 0006, 0007 (no hay 0004) |
| recipes | 0001, 0002_align_fields_and_related_names, 0002_recipeingredient_recipefavorite, 0003, 0005, 0006_seed_recipes, 0007_shoppinglistitem (no hay 0004) |
| insights, market | 0001 |
| payments | 0001, 0002, 0003_remove_mercadopago_payment_method |
| sync | 0001, 0002 |

## Frontend (IndexedDB, Dexie)

Base `root`, versión 5 (`src/shared/db/db.ts`):

| Tabla | Índices | Estado |
|---|---|---|
| scans | `id, scanned_at, verdict` | en uso |
| meals | `id, date, mealType` | en uso |
| healthLogs | `id, date` | en uso |
| recipes | `id, mealType, isFavorited` | en uso |
| favorites | `id, recipe` | en uso |
| shopping_items | `++id, category, bought, isRotative, rotationGroup, idempotencyKey, synced` | legado, solo se limpia al cerrar sesión |
| pending_ops | `++id, idempotencyKey, status, type, [status+createdAt]` | cola offline, se drena con `POST /api/sync/batch/` |

## Landing (waitlist)

Desde el 2026-12-04 (`25b4489`) el formulario de waitlist ya no escribe en Supabase: hace `POST` (JSON, `credentials: "omit"`) a la API pública de leads de Lumina OS (`PUBLIC_LEAD_API_URL`, HTTPS, ruta `/api/public/v1/leads/`). Solo se habilita en builds de producción de Vercel con las cuatro variables `PUBLIC_LEAD_*` y `PUBLIC_TURNSTILE_*`; si falta alguna, el botón queda deshabilitado con el aviso "El formulario no está disponible en este entorno."

| Campo enviado | Notas |
|---|---|
| name, email | requeridos en el cliente |
| message | nuevo, opcional (hasta 5000 caracteres) |
| consent | `true`; el texto pasó a "Autorizo el tratamiento de mis datos personales conforme a la Política de privacidad" (se quitó el enlace a Habeas Data del consentimiento) |
| source | `window.location.pathname` |
| locale | `es` fijo |
| submission_id | UUID por envío, el mismo mientras los datos no cambien (reintentos idempotentes) |
| bot_token | respuesta de Cloudflare Turnstile |

El honeypot `website` ya no se envía: si está lleno, el cliente no envía nada. Cómo guarda Lumina OS el lead: fuera de los repos fuente, No verificado en este sync.

### Tabla Supabase anterior (sin uso en el código)

`supabase/leads.sql` sigue en el repo, pero ningún código de `okroot-page` escribe ya en `public.leads`. Descripción histórica de la tabla compartida (proyecto de producción, misma tabla para TerraCore, OKroot y Lúmina W):

| Campo | Tipo | Notas |
|---|---|---|
| id | uuid | PK, `gen_random_uuid()` |
| created_at | timestamptz | `now()` |
| product | text | `terracore`, `okroot` o `luminaw`; lo fija el servidor |
| email | text | recortado y en minúsculas; único por `(product, email)` |
| name | text | requerido |
| consent_at | timestamptz | hora del servidor al aceptar el consentimiento |
| phone, company, message, source, locale, user_agent, region, operation_size, need, stage | text, null | opcionales; cada API exige los de su formulario |

RLS activo sin políticas y `revoke all` para `anon` y `authenticated`: escribía solo `api/lead.ts` (borrado en `25b4489`) con la llave `service_role`. No guarda IP ni datos de salud. No hay base de staging.

Esquema real según `okroot-page/README.md` (Pendientes): el 2026-11-08 se aplicó la migración `wavival_quote_leads` en el proyecto compartido y `supabase/leads.sql` ya no describe la tabla real. La migración en la base: No verificado.

| Cambio | Detalle |
|---|---|
| `leads_product_check` | acepta también `wavival` |
| Unicidad | `leads_product_email_key` reemplazado por el índice único parcial `leads_product_email_unique_idx` en `(product, email) where product <> 'wavival'`; para OKroot un email repetido sigue dando 409 (`23505`) |
| Columnas nuevas | `services text[]`, `country` (ISO-2), `geo_country`, `budget_range`, `currency` (`COP` o `USD`), `how_found`, `preferred_channel`, `timeline`, `status` (not null, default `new`; `new`, `contacted`, `qualified`, `proposal`, `won`, `lost`), `contacted_at`, `notes` |
| Índices nuevos | `leads_product_created_at_idx`, `leads_product_status_idx` |
| RLS y grants | sin cambios |

Colección de contenido `recetas` (Astro, `src/content.config.ts`): 16 archivos `.md`, validados con Zod (categoría, tiempos, porciones, dificultad, restricciones, ingredientes, beneficios con fuente, `destacada`, `ancho`).

*Sincronizado: 2026-12-07 | Commits revisados: okroot-back 97730a4, okroot-front 5e744ce, okroot-page 8226b77*
