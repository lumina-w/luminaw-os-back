# Rollback de `main` (procedimiento manual)

Cómo devolver producción a una versión estable anterior cuando un release a
`main` sale mal, en `terracore-back` y `terracore-front`.

> **Esto es un procedimiento manual.** No hay workflow de rollback
> automatizado. Cada paso lo ejecuta una persona, y el merge a `main` lo hace
> una persona desde la UI de GitHub. Lo único automático es el deploy que
> dispara cualquier push a `main` (ver "Qué pasa en el VPS").

> Última actualización: 2026-12-12 (versión de `engineering-standards` actualizada a `v1.15.8` y migraciones del 2026-12-09 en la sección de base de datos). Procedimiento verificado el 2026-09-18 contra `origin/main`; referencias (workflows, checks requeridos, `deploy.sh`, host del VPS) re-verificadas el 2026-09-26 contra `origin/dev` (back `a51ef5e`, front `1171c65`) y de nuevo el 2026-12-06 contra `dev` (back `f4e85bc`, front `928c355`). Lo que cambió en `dev` (deploy por digest desde el runner `terracore-vps`, nginx detrás del edge compartido) no está verificado en `stg` ni en `main`: hasta que llegue ahí, `main` puede seguir con el procedimiento anterior.

> **Bloqueo posiblemente parcial.** `automerge-dev.yml` arma el
> auto-merge con el secret `PROMOTE_TOKEN` (según `CLAUDE.md` del back).
> Según el `.claude/CHECKPOINT.md`
> interno del back (fechado 2026-09-23), ese
> secret ya existiría ahí; **no hay evidencia directa** (sin acceso a la API de
> GitHub en este sync) y sigue sin confirmarse en front y page. Mientras no se
> confirme en los tres repos, cuenta con que el paso 1 de "Los PRs y los
> merges" puede no ocurrir solo, y que el merge del PR `revert/* -> dev` lo
> tendrá que hacer una persona una vez los checks requeridos estén en verde.
> Los nombres de esos checks cambiaron: varios workflows son llamadores
> de workflows compartidos (hoy `lumina-w/engineering-standards`, `@v1.15.8` en
> el back, el front y page) y el check se reporta como `"<job llamador> /
> <nombre del job>"` (ver "Los PRs y los merges").

## Resumen

| Nivel | Qué hace | Tiempo | Toca git |
|---|---|---|---|
| 1. Mitigación en el VPS | Vuelve a servir la imagen anterior | Minutos | No |
| 2. Rollback de `main` | Deshace el release malo con un revert que entra por `dev -> stg -> main` y redespliega | 45-60 min en el back, menos en el front (ver "Cuánto tarda") | Sí |
| 3. Después del rollback | Comprueba que nada reintroduce el release malo y vuelve a publicar lo revertido ya corregido | Siguiente ciclo | Sí |

El nivel 1 detiene el daño pero **no es permanente**: el siguiente push a
`main` vuelve a desplegar `HEAD` de `main` (CD construye su imagen y la
despliega por digest). El nivel 2 es lo que hace el rollback duradero.

**Antes de cualquier nivel, lee "Base de datos".** Revertir código no revierte
migraciones.

## Leyenda

- `LOCAL`: en tu máquina, dentro del clon del repo.
- `VPS`: por SSH en el servidor de Hostinger.
- `GITHUB`: en la UI de github.com.

Datos del VPS usados abajo (de `docs/DEPLOYMENT.md` y `deploy/runner/terracore-deploy`
de `terracore-back`): host `77.37.49.224`, usuario `deploy` (`ssh deploy@77.37.49.224`).
El checkout de producción es `/opt/terracore/production` (rama `main`) y el de
staging `/opt/terracore/staging` (rama `stg`): `terracore-deploy` usa esas rutas
fijas y `DEPLOYMENT.md` pide `TERRACORE_REPO_PATH=/opt/terracore/production` y
`TERRACORE_STG_REPO_PATH=/opt/terracore/staging` como variables de GitHub (las
usa `deploy-on-dispatch.yml`, sin valor por defecto). El valor real de esas
variables en GitHub **No verificado**. Compose en
`/opt/terracore/production/backend/docker-compose.prod.yml` (proyecto
`terracore-prod`).

> Resuelto en `dev`: `terracore-back/docs/DEPLOYMENT.md` ya dice
> `77.37.49.224` (antes `root@2.24.66.223`). Ningún workflow entra por SSH:
> los deploys corren en el runner `terracore-vps`, en el propio VPS.

---

## Paso 0: identificar el commit estable

Buscas el último commit de `main` que estuvo en producción y funcionaba.

### Backend (`terracore-back`)

`GITHUB`: Actions, workflow **CD Production**, filtrar por branch `main`. La
última ejecución con los dos jobs (`Build, scan and push image to GHCR` y
`Deploy to Production`; en `dev` ya no hay job `pytest` en CD) en
verde **antes** del release malo: su commit es el estable. Una ejecución
verde significa que `deploy.sh` pasó el health check. El resumen del job de
imagen muestra la imagen `ghcr.io/lumina-w/terracore-back@sha256:...` y el tag
`main-<sha>`: ese digest es el que usa el nivel 1.

Lo mismo desde `LOCAL`:

```bash
gh run list -R lumina-w/terracore-back -w "CD Production" -b main \
  --status success -L 10 --json headSha,createdAt,displayTitle \
  --jq '.[] | "\(.createdAt)  \(.headSha)  \(.displayTitle)"'
```

Tags: solo existe `v0.1.0-backend-stable` (mayo 2026), demasiado viejo para un
rollback normal. Los releases no se etiquetan, así que el SHA de la ejecución
de CD es la referencia real.

### Frontend (`terracore-front`)

Cada push a `main` publica la imagen `ghcr.io/lumina-w/terracore-front:main-<sha completo>`
y avisa al back, que la despliega por digest. Hay que identificar dos cosas:

1. **El commit estable:** `GITHUB` > Actions de `terracore-front` > **CD
   Production** > branch `main`, última ejecución verde anterior al release
   malo.

   ```bash
   gh run list -R lumina-w/terracore-front -w "CD Production" -b main \
     --status success -L 10 --json headSha,createdAt,displayTitle \
     --jq '.[] | "\(.createdAt)  \(.headSha)  \(.displayTitle)"'
   ```

2. **El digest de su imagen** (solo para el nivel 1). Cualquiera de estas:
   - `GITHUB`: Actions de `terracore-back` > **Deploy on Front Image Update**:
     el resumen de cada ejecución muestra `Environment` y `Digest`.
   - `LOCAL` (requiere `docker login ghcr.io` con acceso al paquete):
     ```bash
     docker buildx imagetools inspect ghcr.io/lumina-w/terracore-front:main-<sha>
     # usa la línea "Digest: sha256:..."
     ```
   - `VPS`: `docker images --digests ghcr.io/lumina-w/terracore-front`
     lista los digests ya descargados en el servidor.

El front no tiene tags de git.

---

## Nivel 1: mitigación inmediata en el VPS (sin git)

### Backend

En `dev` (back #322 y anteriores, sin verificar en `main`) la imagen del back
(`web`, `scheduler`, `celery` y `celery-beat` corren la misma,
`ghcr.io/lumina-w/terracore-back@${BACK_IMAGE_TAG}` en `docker-compose.prod.yml`)
la construye CD y el VPS la descarga por digest; nada se construye en el VPS.
`backend/.env` guarda en `BACK_IMAGE_TAG` el digest que sirve tráfico, así que
volver atrás es desplegar el digest anterior:

```bash
# VPS, como deploy
cd /opt/terracore/production
grep '^BACK_IMAGE_TAG=' backend/.env              # digest actual, anótalo por si hay que volver
bash deploy.sh sha256:<digest estable>
```

`deploy.sh` con un digest como argumento: descarga la imagen con el stack viejo
todavía sirviendo (si falla la descarga, no toca nada), hace el `pg_dump` previo,
corre `migrate`, escribe el digest en `BACK_IMAGE_TAG`, recrea `web`,
`scheduler`, `celery` y `celery-beat`, aplica y recarga `nginx` y espera el
health check. Si un deploy falla el health check, imprime él mismo el comando
de vuelta (`bash deploy.sh <digest anterior>`). Comprobar a mano:

```bash
# VPS
cd /opt/terracore/production/backend
docker compose -f docker-compose.prod.yml exec -T nginx \
  wget -q -O - --header "Host: app.terracoreapp.co" http://127.0.0.1/api/v1/health/
```

El health check va dentro del contenedor `nginx` por su `:80`: desde el
2026-12-01 nginx ya no publica 80/443 (los tiene el edge compartido,
`/opt/shared-edge`), así que el `curl -k https://127.0.0.1/...` anterior ya no
llega a TerraCore.

Límites:

- Sin `DEPLOY_SHA`, `deploy.sh` hace `git reset --hard origin/main`: el
  checkout (configuración de nginx, compose, scripts) queda en el commit del
  release malo aunque la imagen sea la estable. Si el release malo cambió esos
  archivos, la mitigación no los deshace.
- El digest estable tiene que existir todavía en GHCR y el usuario `deploy`
  tiene que poder descargarlo (`deploy.sh` lo advierte: "not logged in to GHCR
  as this user"). La retención de imágenes en GHCR **No verificado**.
- El primer deploy por digest no tiene digest anterior registrado ("nothing
  to roll back to"): en ese caso, ve al nivel 2.
- Si el release malo aplicó migraciones, la imagen vieja corre contra el
  esquema nuevo. Ver "Base de datos".

> Lo que este nivel decía antes (`terracore-web:previous`, `tag_rollback_image`
> en `ops/deploy-lib.sh`, `ALLOW_NO_ROLLBACK=1`, el `docker image prune -af`
> nocturno) ya no está en `dev`: `ops/deploy-lib.sh` no existe y `deploy.sh` no
> etiqueta imágenes. Sigue valiendo para `main` solo si `main` aún no tiene el
> deploy por digest (**No verificado**).

### Frontend

La forma preferida es volver a correr el deploy del front con el digest
estable, sin tocar archivos a mano: `GITHUB` > Actions de `terracore-back` >
**Deploy on Front Image Update** > Run workflow, con `environment: main` e
`image_digest: sha256:<digest estable>` (`workflow_dispatch`). Corre en el runner
`terracore-vps`, entra a GHCR con un login de solo lectura que se borra al
terminar, reescribe `FRONT_IMAGE_TAG` en el mismo archivo (conserva dueño,
modo y ACL), hace `docker compose -f docker-compose.prod.yml up -d` y recarga
nginx.

Equivalente manual, si Actions no está disponible:

```bash
# VPS, como deploy
cd /opt/terracore/production/backend
grep '^FRONT_IMAGE_TAG=' .env            # anota el valor actual por si hay que volver
# editar FRONT_IMAGE_TAG en el sitio, sin sed -i (ver abajo)
docker compose -f docker-compose.prod.yml up -d front
docker compose -f docker-compose.prod.yml exec -T nginx sh -c 'nginx -t && nginx -s reload'
```

No uses `sed -i`: escribe un archivo nuevo y cambia el dueño y la ACL de
`.env`, que el usuario del runner necesita para el siguiente deploy del front
(comentario de `deploy-on-dispatch.yml`). El método exacto de edición en el
sitio queda a criterio de quien opera (el workflow usa una función
`set_env_var` que copia el contenido sobre el mismo archivo).

El compose referencia la imagen como
`ghcr.io/lumina-w/terracore-front@${FRONT_IMAGE_TAG}`, por eso el valor es el
digest `sha256:...` y no el tag `main-<sha>`.

Límites:

- El próximo push a `main` del front sobrescribe `FRONT_IMAGE_TAG` vía
  `repository_dispatch` (evento `front-image-updated`).
- El front es una PWA (`vite-plugin-pwa`): los navegadores que ya tienen el
  service worker del release malo pueden tardar en tomar la versión vieja
  hasta que el SW se actualice o el usuario recargue.

> **Resuelto (commit `4b45b69`):** `deploy-on-dispatch.yml` hace
> `cd "${TERRACORE_REPO_PATH:?}/backend"` y edita `backend/.env`
> (`FRONT_IMAGE_TAG`), el mismo `.env` que lee `docker-compose.prod.yml`.

---

## Nivel 2: rollback de `main` en git

Objetivo: un commit nuevo que deshace los cambios del release malo y llega a
`main` por el flujo normal `dev -> stg -> main`. No se reescribe historia.

> **No hay atajo de emergencia.** Desde el 2026-09-18, `dev`, `stg` y `main`
> tienen branch protection en los dos repos, con `enforce_admins` activo:
> nadie, tampoco un admin, puede empujar directo ni mergear un PR con un check
> requerido en rojo. Un PR `revert/* -> main` falla `validate-pr-base` (con
> base `main` solo acepta head `stg`, o una rama cuyo árbol sea idéntico a
> `stg` según `git diff --quiet`, excepción pensada solo para resolver
> conflictos de promoción; un revert real nunca la cumple) y queda bloqueado
> igual que cualquier otro PR. La decisión es: siempre `dev -> stg -> main`,
> sin excepción. Ese es el único camino.

### Por qué no `git push --force`

- Rompe la historia compartida: `stg` y `dev` siguen teniendo los commits
  malos y el siguiente `stg -> main` los reintroduce en silencio.
- Los hooks locales bloquean cualquier push o merge directo a `main`, sin
  excepción.
- `main` tiene branch protection con force push y borrado bloqueados y
  `enforce_admins` activo (verificado 2026-09-18): GitHub rechaza el force
  push aunque lo intente un admin.

### Qué implica pasar por `dev -> stg -> main`

- **El revert se construye sobre `dev`, no sobre `main`.** No sirve dejar el
  árbol igual al de `STABLE`: sobre `dev` eso borraría todo lo que `dev` tiene
  y `main` no. Se aplica solo el cambio inverso al release malo.
- **Cada promoción arrastra lo pendiente.** `dev -> stg` lleva todo lo que
  haya en `dev`, y `stg -> main` todo lo que haya en `stg`. Si hay trabajo sin
  liberar en cualquiera de las dos, llega a producción junto con el rollback.
  Revísalo antes (ver "Comandos"). Si no se puede liberar, sácalo de `dev` con
  su propio revert por PR, o quédate en el nivel 1 hasta que se pueda.
- **Producción sigue con el release malo** durante todo el camino, salvo que
  hayas aplicado el nivel 1. Aplícalo primero siempre que puedas.

### Cuánto tarda

Duraciones medidas en ejecuciones reales del 2026-09-18. Solo cuentan
máquina: súmale el tiempo de revisar y mergear cada PR a mano.

| Paso | Backend | Frontend |
|---|---|---|
| Hook `pre-push` local al publicar la rama `revert/*` | 3-5 min (suite completa) | 2-3 min (format, lint, test, build) |
| CI del PR `revert/* -> dev` | ~7 min | ~2 min |
| CI del PR `dev -> stg` | ~7 min | ~2 min |
| CI del PR `stg -> main` | ~7 min | ~2 min |
| `cd-production.yml` tras el merge a `main` | ~8 min (medido con el CD anterior, `pytest` + deploy por SSH; con el de `dev`, imagen + Trivy + deploy por digest, **No verificado**) | ~3 min, más el deploy por `repository_dispatch` en el back |
| **Total de máquina** | **~35 min** | **~15 min** |

Cuenta con **45-60 min** para el backend de punta a punta, frente a los
15-30 min que asumía un PR directo a `main`. Si `dev` recibió otro merge
mientras tanto, el PR a `dev` pide ponerse al día (ver abajo), y eso añade
otra ronda de CI.

### Comandos

Mismo procedimiento en los dos repos. Cambia solo la carpeta.

```bash
# LOCAL
cd ~/Projects/luminaw/products/terracore/terracore-back     # o terracore-front
git status --porcelain                              # debe salir vacío
git fetch --all --prune --tags

STABLE=<sha del paso 0>
BAD=$(git rev-parse origin/main)                    # lo que está en producción
git cat-file -t "$STABLE"                           # debe decir: commit
git log --oneline "$STABLE".."$BAD"                 # lo que se va a deshacer

# Qué más viaja a producción con el rollback. Se compara contenido, no
# commits, porque dev, stg y main tienen historia disjunta.
git diff --stat origin/main origin/stg
git diff --stat origin/stg origin/dev

git switch -c "revert/rollback-main-$(date +%Y%m%d)" origin/dev
git diff --binary "$BAD" "$STABLE" | git apply --index --3way
git diff --cached --stat                            # revisar; resolver conflictos si los hay
git commit -m "revert: roll main back to ${STABLE:0:7}" \
  -m "Undoes the changes between ${STABLE} and ${BAD} (broken release). Promoted dev -> stg -> main like any other change."

git push -u origin HEAD
gh pr create --base dev \
  --title "revert: roll main back to ${STABLE:0:7}" \
  --body "Emergency rollback of main to ${STABLE}. Manual procedure, see docs/rollback-main.md. Must be promoted dev -> stg -> main."
```

`git diff "$BAD" "$STABLE" | git apply --3way` aplica sobre `dev` solo el
cambio inverso al release malo, incluidos archivos creados o borrados, y
funciona aunque el rango contenga merges (a diferencia de `git revert`, que
con merges necesita `-m` commit por commit). Si `dev` tocó los mismos
archivos después, `--3way` deja los conflictos marcados en el árbol:
resuélvelos a mano, `git add` y sigue con el commit.

### Los PRs y los merges

Son tres PRs, en este orden:

1. **`revert/* -> dev`.** Se mergea **solo** por `automerge-dev.yml` (merge commit, nunca squash)
   cuando los checks requeridos están en verde y la rama está al día; nadie
   lo mergea a mano. Si alguien mergeó a `dev` mientras tanto, trae
   `origin/dev` a la rama `revert/*`, vuelve a hacer push y espera otra ronda
   de CI. `automerge-dev.yml` es hoy un llamador de
   `lumina-w/engineering-standards/.github/workflows/automerge-dev.yml`
   (`@v1.15.8` en el back, el front y page) y arma el merge con
   `PROMOTE_TOKEN`: si el secret falta, el job falla y el PR queda abierto (ver
   el bloqueo al inicio del documento).
2. **`dev -> stg`.** `promote-dev-to-stg.yml` lo abre y mergea solo a las
   10:00 UTC (05:00 COT). En una emergencia no esperes: abre el PR
   `dev -> stg` a mano y lo mergea **una persona** desde la UI (`GITHUB`).
   Al mergear, `cd-staging.yml` despliega a staging.
3. **`stg -> main`.** Lo mergea siempre **una persona** desde la UI, nunca
   una sesión de Claude. Al mergear, `cd-production.yml` despliega a producción
   (ver "Qué pasa en el VPS").

Los tres exigen en verde los mismos checks requeridos:
`PR base must follow dev -> stg -> main`, el de lint y test
(`Lint & test (pytest)` en el back, `Lint, build & test` en el front),
`Docker build (backend)` o `Docker build (frontend)`, y
`Secret scan (gitleaks)`. Con `enforce_admins` no se pueden saltar. Los
informativos (CodeQL, bandit, pip-audit, npm audit, Claude Code Review) no
bloquean. En `dev`, el `ci.yml` del back suma el job `Deploy runner entry
point (shellcheck, tests)`; si es requerido en branch protection **No
verificado** (es configuración de GitHub).

> Desde el 2026-09-25, `commit-lint.yml`, `pr-title.yml`, `validate-pr-base.yml`,
> `promote-dev-to-stg.yml`, el job de gitleaks de `ci.yml`/`security.yml` y
> CodeQL pasaron a ser llamadores delgados de workflows compartidos (entonces
> `lumina-w/agents/.github/workflows/*@v4`; en `dev`, de
> `lumina-w/engineering-standards/.github/workflows/*`, `@v1.15.8` en el back, el front y page
> en el front y page).
> El nombre de check que reporta GitHub cambió a `"<job llamador> / <nombre del
> job>"` (por ejemplo `gitleaks / Secret scan (gitleaks)`). Si branch protection
> todavía apunta a los nombres viejos, el check requerido nunca se satisface y
> el PR queda bloqueado aunque el job pase; confírmalo antes de depender de
> este flujo en una emergencia. Desde el 2026-12-01 (back #299, front #267)
> los workflows de la app corren en runners alojados por GitHub; el runner de
> los jobs compartidos se elige en `lumina-w/engineering-standards` (**No
> verificado**). Los jobs `deploy` de `cd-*.yml` ya no usan SSH: corren en el
> runner `terracore-vps` (ver "Qué pasa en el VPS").

Si un check requerido falla por algo ajeno al revert (un test intermitente,
un fallo de infraestructura), la única salida es re-ejecutarlo o arreglarlo.

### Qué pasa en el VPS

Al mergear el PR `stg -> main`, el push a `main` dispara solo el deploy:

- **Backend** (en `dev`; en `main` **No verificado**): `cd-production.yml`
  construye la imagen (`main-<sha>`), la escanea con Trivy (CRITICAL con
  parche bloquea) y la sube a GHCR; luego el job `Deploy to Production` corre
  en el runner `terracore-vps` (en el VPS) y solo ejecuta
  `sudo -n -u deploy /usr/local/sbin/terracore-deploy prod <sha> <digest>`
  (`deploy/runner/terracore-deploy`, permitido por `deploy/runner/sudoers`).
  Ese script se niega si el commit no está en `origin/main`, deja
  `/opt/terracore/production` en ese commit y corre `deploy.sh <digest>`:
  descarga la imagen, **hace un `pg_dump` antes de migrar** (salvo
  `SKIP_PRE_MIGRATION_BACKUP=1`), corre `migrate`, guarda el digest en
  `BACK_IMAGE_TAG`, recrea `web`, `scheduler`, `celery` y `celery-beat`,
  aplica y recarga `nginx` y comprueba `/api/v1/health/` dentro de nginx.
- **Frontend:** `cd-production.yml` (llamador de
  `shared-cd-docker-publish.yml`) construye y publica
  `main-<sha del merge commit en main>` en GHCR y avisa al back
  (`front-image-updated`). `deploy-on-dispatch.yml` corre en `terracore-vps`,
  descarga el digest con un login de GHCR de solo lectura que borra al
  terminar, actualiza `FRONT_IMAGE_TAG`, hace `up -d` del compose de
  producción y recarga nginx.

Sin GitHub Actions no se puede mergear ningún PR, porque los checks
requeridos nunca llegan a reportar: en ese caso la única opción es el nivel 1.
El equivalente manual de abajo solo sirve si el merge a `main` ya ocurrió y el
deploy de Actions no corrió o falló. Si `main` todavía no tiene el revert,
esto vuelve a desplegar el release malo.

Equivalente manual del backend (necesita el digest de la imagen del commit
de `main`, que publica el job de imagen de CD; sin argumento, `deploy.sh`
vuelve a desplegar el digest que ya está en `BACK_IMAGE_TAG`):

```bash
# VPS, como deploy
cd /opt/terracore/production
bash deploy.sh sha256:<digest de la imagen de main>
```

El front no se construye en el VPS: sin Actions, la única opción es el
nivel 1 con el digest de una imagen estable que ya exista en GHCR.

Verificación en ambos casos:

```bash
# VPS
cd /opt/terracore/production && git log --oneline -1   # debe ser el merge del PR stg -> main
grep -E '^(BACK|FRONT)_IMAGE_TAG=' backend/.env
docker compose -f backend/docker-compose.prod.yml exec -T nginx \
  wget -q -O - --header "Host: app.terracoreapp.co" http://127.0.0.1/api/v1/health/
docker inspect --format '{{.Config.Image}}' terracore-front
```

Y que el revert quedó completo en `main`:

```bash
# LOCAL
git fetch origin
git diff --stat "$STABLE" origin/main -- $(git diff --name-only "$STABLE" "$BAD")
```

Debe salir vacío, salvo cambios de `dev` o `stg` en esos mismos archivos que
viajaron con el rollback (los viste en "Comandos").

---

## Nivel 3: después del rollback

1. **No hay que propagar el revert.** Ya está en `dev` y en `stg`, porque
   entró por ahí en el nivel 2. Un PR `main -> dev` tampoco serviría: `dev`
   exige que la rama esté al día, y poner `main` al día con `dev` requeriría
   un push directo a `main`, que la protección bloquea. Lo que sí hay que
   comprobar es que nada de lo mergeado a `dev` durante el rollback vuelva a
   traer los archivos revertidos:

   ```bash
   # LOCAL
   git fetch origin
   git diff --stat "$STABLE" origin/dev -- $(git diff --name-only "$STABLE" "$BAD")
   ```

   Debe salir vacío, o mostrar solo cambios intencionados en esos archivos.
2. **Para volver a publicar el cambio revertido** una vez corregido: en una
   rama desde `dev`, `git revert <sha del commit de revert>` (el commit
   `revert: roll main back to ...` que entró a `dev` en el nivel 2) y encima
   la corrección. Luego sigue el flujo normal `dev -> stg -> main`. Sin ese
   revert del revert, git considera esos cambios ya "descartados" y no
   vuelven.
3. Dejar registro del incidente: qué se revirtió, el `STABLE` usado y si hubo
   operaciones de base de datos.

---

## Base de datos

> **Un rollback de código no revierte migraciones.** `deploy.sh` solo migra
> hacia adelante. Si el release malo aplicó migraciones, el código viejo
> queda corriendo contra el esquema nuevo.

### 1. ¿El release malo trajo migraciones?

```bash
# LOCAL, en terracore-back
git diff --name-only --diff-filter=A "$STABLE" origin/main -- 'backend/**/migrations/*.py'
```

- **Nada:** el rollback de código es seguro respecto al esquema.
- **Solo aditivas** (tablas nuevas, columnas nullable o con default): el
  código viejo suele tolerarlas. Se puede dejar el esquema como está.
- **Cualquier otra cosa** (columnas `NOT NULL` sin default, renames, borrados,
  cambios de tipo, `RunPython`): hay que decidir antes del rollback de código.

> **Ojo con "con default".** Django no deja el default en la base: una columna
> nueva `NOT NULL` con `default=` en el modelo queda sin default en Postgres
> (salvo `db_default`, que casi ninguna de estas migraciones usa; la excepción es `core` `0016_tenant_updated_at`, que sí lo pone en `Tenant.updated_at`), así que el código viejo
> falla al insertar filas en esa tabla. Las migraciones de `dev` que aún no
> constan en `main` (ver `data-model`) agregan muchas así: entre otras
> `accounts` `0028_user_created_at` y `0029_user_notes`; `animals` `0013`,
> `0014`, `0016` (`sex`), `0018` y `0020_animal_age`; `crops` `0004` y `0006`;
> `finance` `0008_semilla_money_records`, `0011_purchase_created_at` y
> `0012_lossrecord_notes`; `health` `0014`, `0015_health_events` y `0019`;
> `inventory` `0015`, `0016`, `0019`, `0021_tool_created_at` y
> `0023_supply_and_tool_sales`; `notifications` `0009` y `0010`; `production`
> `0011` a `0013`. Las del 2026-12-09 (`billing` `0005` y `0006`, `core` `0016` y `0017`, `catalog` `0001`, `commercial` `0001`) son aditivas: `Payment.currency` tiene default `COP` en el modelo y `Tenant.updated_at` tiene `db_default`, `custom_price_cents` y `erased_at` aceptan nulo; `billing` `0005` además cambia `Payment.tenant` a `PROTECT`, que es una regla de Django sin cambio de esquema que el código viejo no necesita. `core` `0016` rellena `updated_at` con `created_at` y su reversa es `noop`. Tras promoverlas, un nivel 1 a una imagen anterior a ellas
> deja de poder crear animales, cultivos, insumos, lotes, eventos de salud,
> compras, pérdidas, herramientas o notificaciones hasta deshacerlas o
> corregir hacia adelante.
>
> **Rellenos que deshacer no devuelve.** Todas tienen reversa, pero varias
> con `RunPython.noop`: deshacerlas quita el esquema y no restaura los datos que
> reescribieron. `inventory` `0020_tool_tenant_code_live_uniq` renombra códigos
> de herramienta duplicados (sufijos `-2`, `-3`); `finance`
> `0012_worker_profile_per_user` (no atómica) deja un solo trabajador por
> usuario, quita el usuario a los demás y crea o actualiza uno por cada
> usuario; `core` `0014_tenant_trial_has_end_date` fecha las pruebas abiertas;
> `finance` `0009_paid_purchases_payment` crea pagos; `animals` `0017` y
> `0020`, `health` `0015`, `inventory` `0022_toolmaintenance` y `production`
> `0012` rellenan datos. `crops` `0005` y `0007` sí tienen reversa con datos.

### 2. Deshacer migraciones (antes de revertir el código)

Tiene que correrse **mientras `web` todavía tiene el código nuevo**, porque es
el único que contiene los archivos de esas migraciones. Después del rollback
de código ya no existen en el contenedor.

```bash
# VPS
cd /opt/terracore/production
bash ops/backup-pg.sh                                   # dump fresco primero
docker compose -f backend/docker-compose.prod.yml exec web python manage.py showmigrations <app>
docker compose -f backend/docker-compose.prod.yml exec web \
  python manage.py migrate <app> <última migración presente en STABLE>
```

No todas se pueden deshacer: `RunPython` sin `reverse_code` falla, y deshacer
un `AddField` borra los datos que ya se escribieron en esa columna.

### 3. Último recurso: restaurar el dump previo al deploy

`deploy.sh` hace un `pg_dump` justo antes de migrar (`ops/backup-pg.sh`), en
`/opt/backups/terracore/postgres/daily/terracore_<YYYYMMDD_HHMMSS>.sql.gz`. El del
deploy malo es el de timestamp inmediatamente anterior a ese deploy.

```bash
# VPS
cd /opt/terracore/production
ls -lt /opt/backups/terracore/postgres/daily/ | head
./ops/restore-pg.sh /opt/backups/terracore/postgres/daily/terracore_<timestamp>.sql.gz
```

- `restore-pg.sh` pide confirmación y **borra y recrea** la base: se pierde
  todo lo escrito desde ese dump (pagos de Wompi, registros de usuarios).
- La retención diaria es de 7 días. Pasado eso el dump previo al deploy puede
  ya no existir.
- Según `DEPLOYMENT.md`, nunca se ha verificado una restauración en este
  servidor, y los backups solo viven en el disco del VPS (el offsite está
  desactivado por defecto, `BACKUP_OFFSITE_ENABLED=false` en `ops/backup-all.sh`).

### Staging

El revert pasa por `stg` antes de llegar a `main` (nivel 2), y al mergear
`dev -> stg`, `cd-staging.yml` despliega staging con `deploy-stg.sh`. Staging
tiene su propia base (`terracore-stg-db`) y se aplica lo mismo que arriba: su
deploy solo migra hacia adelante, así que el revert de código no deshace las
migraciones que el release malo ya aplicó ahí.

- Si hay que deshacerlas, hazlo **antes de mergear `dev -> stg`**, mientras
  `terracore-stg-web` todavía tiene el código nuevo:

  ```bash
  # VPS
  cd /opt/terracore/staging       # TERRACORE_STG_REPO_PATH según DEPLOYMENT.md
  docker compose --env-file backend/.env.stg -f backend/docker-compose.stg.yml exec web python manage.py showmigrations <app>
  docker compose --env-file backend/.env.stg -f backend/docker-compose.stg.yml exec web \
    python manage.py migrate <app> <última migración presente en STABLE>
  ```

- Staging no tiene dump previo al deploy: `deploy-stg.sh` no hace backup y
  `ops/backup-pg.sh` está fijado a la base de producción. No hay un "último
  recurso" equivalente. Sus datos se consideran desechables: si el esquema
  queda inservible, se recrea la base.

### Frontend: IndexedDB

El front guarda datos offline en IndexedDB con Dexie (`src/lib/db.ts`, en
`dev` `version(9)`; las versiones 8 y 9 piden un pull completo al subir). Si el release malo subió esa versión, volver a código con una
versión menor hace que Dexie falle al abrir la base en los navegadores que ya
la actualizaron (`VersionError`), y el outbox de cambios sin sincronizar queda
inaccesible. Antes de revertir el front, revisa:

```bash
# LOCAL, en terracore-front
git diff "$STABLE" origin/main -- src/lib/db.ts
```

Si la versión cambió, no hagas rollback de código del front: corrige hacia
adelante.

---
*Sincronizado: 2026-12-12 | Commits revisados: terracore-back bbd7d7d, terracore-front 27fff86, terracore-page f72a3b3*
