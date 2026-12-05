# AGENTS.md

> Última actualización: 2026-12-05

Guía para agentes que trabajan en este repo distintos de Claude Code (por
ejemplo Codex). La fuente de verdad es [`CLAUDE.md`](CLAUDE.md): léelo entero
antes de tocar código. Aquí solo va lo que un agente delegado necesita saber.

## Estándar obligatorio

Todo agente (Claude Code, Codex, Cursor, Copilot u otro), en la máquina de
quien sea o en CI, sigue [`.agents/agent-standard.md`](.agents/agent-standard.md):
el estándar de agentes de Lúmina W (ramas, commits, verificación, choques,
PRs, merges, documentación, desarrollo dentro del contenedor). Es una copia
exacta de `docs/agent-standard.md` de `lumina-w/engineering-standards`
(`v0.18.1`): no se edita aquí, se cambia allá y se recopia. Este archivo y
`CLAUDE.md` solo agregan lo propio de este repo y ganan donde se solapan.

## Cómo se reparte el trabajo

Claude Code entiende el problema, planea, decide la arquitectura y revisa. Tú
recibes una tarea acotada (construcción repetitiva, un refactor grande o un
error atorado) y devuelves un cambio que Claude va a revisar: nada de lo que
entregas se da por bueno sin esa revisión. Si fallas dos veces en la misma tarea,
regresa a Claude; no insistas una tercera vez.

## Reglas

- Trabaja sobre la rama que te asignen, con el flujo de la sección *Git* de
  `CLAUDE.md`. No pushees a `dev`, `stg` ni `main`, y no toques
  `.claude/shared-git-flow.md` (es idéntico en ocho repos).
- Una tarea está terminada cuando `npm run build`, `npm run lint` y `npm test`
  pasan sin errores. Córrelas y reporta el resultado real de cada una.
- Cambios de `prisma/schema.prisma` llevan su migración nueva. No edites
  migraciones ya mergeadas ([`docs/DATABASE.md`](docs/DATABASE.md)).
- El copy del sitio va en español e inglés; el código, los commits y los PR, en
  inglés.
- Las reglas de las secciones *Seguridad* y *Restricciones* de `CLAUDE.md` no se
  negocian. El detalle está en [`docs/SECURITY.md`](docs/SECURITY.md).
- Actualiza los `.md` que tu cambio toque, con su fecha (tabla en la sección
  *Documentación* de `CLAUDE.md`). Si cambias una ruta de `src/app/api`, eso
  incluye [`docs/API.md`](docs/API.md).

## Qué devolver

Un resumen corto: qué cambiaste y por qué, qué archivos, qué comandos corriste
con su resultado, y qué no pudiste verificar. Si algo del encargo no encaja con
el código, dilo en vez de asumir.
