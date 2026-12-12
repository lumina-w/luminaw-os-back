# Versiones y releases

> Última actualización: 2026-10-02

El estándar de releases (formato de versión, cómo se elige el número, forma del
changelog y qué comprueba el workflow) es común a los repos de producto y vive en
[`docs/release-standard.md`](https://github.com/lumina-w/dev-standards/blob/main/docs/release-standard.md)
de `lumina-w/dev-standards`. Aquí solo está lo propio de este repo.

## Lo propio de este repo

- **Changelog:** [`CHANGELOG.md`](CHANGELOG.md). Lo que aún no sale va bajo
  `[Sin publicar]`.
- **Archivo de versión:** `package.json` (y `package-lock.json`). Su versión debe
  coincidir con el tag.
- **Workflow:** `.github/workflows/release.yml`, que llama a `shared-release.yml`
  de `lumina-w/engineering-standards` (tag `v0.12.0`) y corre en `ubuntu-latest`. Se
  lanza desde la pestaña Actions, en `Release`, `Run workflow`. Corre desde `dev`
  (la rama por defecto) pero siempre toma `main`.
- **Versión actual:** `1.0.0`. Es la primera; antes el repo no tenía tags ni
  releases.

## Cómo se hace un release

1. Todo lo que entra en la versión ya está en `main`: se promueve `dev -> stg ->
   main`, y el último paso lo hace la dueña.
2. Claude propone la versión y la sección del changelog: lista los PRs mergeados
   en `dev` desde el último tag y aplica la tabla del estándar. La dueña confirma.
3. Un PR contra `dev` pasa `[Sin publicar]` a `[X.Y.Z] - AAAA-MM-DD`, deja una
   `[Sin publicar]` vacía arriba y sube la versión con
   `npm version X.Y.Z --no-git-tag-version`. Se promueve a `main` como cualquier
   cambio.
4. En Actions, `Release`, `Run workflow`: escribe la versión sin la `v` y marca
   `prerelease` solo si lleva sufijo (`1.1.0-rc.1`). Con `dry-run` hace todas las
   comprobaciones y no crea nada.
5. Revisa la página del release y que producción coincida.

Si una comprobación falla, el workflow no crea nada y el mensaje dice qué falta.
Un release equivocado se corrige con una versión PATCH nueva: los tags no se
mueven ni se borran.

## Herramientas de Claude

Las herramientas de la sesión de Claude solo leen releases y tags, y el proxy de
la sesión bloquea empujar tags. Por eso el tag y el release los crea el workflow.
Claude lo puede lanzar si la herramienta de Actions de la sesión lo permite; si
no, lo lanza la dueña desde la pestaña Actions.
