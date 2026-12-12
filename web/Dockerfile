# syntax=docker/dockerfile:1
# luminaw web image. Built with the repository root as context
# (docker build --file web/Dockerfile .), because web builds @luminaw/ui from
# ui/ and installs from the root lockfile; web/Dockerfile.dockerignore keeps
# the other components out.
# Stages (container dependencies standard, engineering-standards):
#   deps     pnpm install from pnpm-lock.yaml, nothing else
#   dev      deps plus the source; local (Vite dev server), CI checks and tests
#   build    `pnpm build` into dist/
#   runtime  nginx on 8080 serving dist/ with the SPA fallback; the default target
# Dependencies install only here, when the image is built: a source change
# reuses the dependency layer, only a manifest or lockfile change reinstalls.
#
# NODE_VERSION comes from .nvmrc (Compose and CI pass it). The base image is
# pinned by digest; the deps stage fails when it does not match .nvmrc, so a
# version bump also needs a new digest.
# @luminaw/ui comes from GitHub Packages: CI and CD pass a read token as
# the build secret `npm_token`, which never lands in a layer.
ARG NODE_VERSION

FROM node:${NODE_VERSION}-bookworm-slim@sha256:115c0283a4266dd3efe6c0cd3841738842d8fd66fb8b4fd2eebbaee2ff7d27b8 AS deps
ARG NODE_VERSION
RUN node -e 'const [v, want] = [process.versions.node, process.argv[1]]; if (v !== want && !v.startsWith(want + ".")) { console.error(`node image is ${v}, .nvmrc is ${want}`); process.exit(1) }' "${NODE_VERSION:?NODE_VERSION build argument is required}"
ENV COREPACK_HOME=/opt/corepack
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY web/package.json ./web/
COPY ui/package.json ./ui/
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile --filter web...

FROM deps AS dev
# git and jq: .devcontainer/install-standards.sh installs the
# engineering-standards git and Claude Code hooks from the dev container.
RUN apt-get update \
    && apt-get install --yes --no-install-recommends git jq ca-certificates \
    && rm -rf /var/lib/apt/lists/*
COPY ui ./ui
COPY web ./web
WORKDIR /app/web
EXPOSE 5173
CMD ["pnpm", "exec", "vite", "--host", "0.0.0.0", "--port", "5173"]

FROM deps AS build
COPY ui ./ui
COPY web ./web
RUN pnpm --filter @luminaw/ui run build && pnpm --filter web run build

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e AS runtime
# The pinned base can lag behind Alpine security fixes; upgrading its packages
# keeps the image clear of fixed CVEs. The base runs as UID 101, restored after.
USER root
RUN apk upgrade --no-cache
USER 101
COPY --chmod=0644 web/deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/web/dist /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
