# syntax=docker/dockerfile:1
# w-ui image (container dependencies standard, engineering-standards).
# Stages:
#   deps     pnpm install from pnpm-lock.yaml, nothing else
#   dev      deps plus Chromium for the Playwright accessibility suite and the
#            source; Storybook in Compose, CI checks and tests
#   build    the library in dist/ (published from here) and the static
#            Storybook in storybook-static/
#   runtime  unprivileged nginx on 8080 serving the static Storybook as the
#            release attaches it; the default target
# Dependencies install only here, when the image is built: a source change
# reuses the dependency layer, only a manifest or lockfile change reinstalls.
#
# NODE_VERSION comes from .nvmrc (Compose and CI pass it). The base image is
# pinned by digest; the deps stage fails when it does not match .nvmrc, so a
# version bump also needs a new digest.
ARG NODE_VERSION

FROM node:${NODE_VERSION}-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS deps
ARG NODE_VERSION
RUN node -e 'const [v, want] = [process.versions.node, process.argv[1]]; if (v !== want && !v.startsWith(want + ".")) { console.error(`node image is ${v}, .nvmrc is ${want}`); process.exit(1) }' "${NODE_VERSION:?NODE_VERSION build argument is required}"
ENV COREPACK_HOME=/opt/corepack \
    TZ=America/Bogota
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

FROM deps AS dev
# git and jq: .devcontainer/install-standards.sh installs the
# engineering-standards git and Claude Code hooks from the dev container.
# Chromium (with its system libraries) runs the accessibility suite; it is
# installed at build time, never when a container starts.
ENV PLAYWRIGHT_BROWSERS_PATH=/opt/playwright
RUN apt-get update \
    && apt-get install --yes --no-install-recommends git jq ca-certificates \
    && pnpm exec playwright install --with-deps chromium \
    && rm -rf /var/lib/apt/lists/*
# Compose and CI bind-mount the checkout over this copy; node_modules stays
# the image's own (an anonymous volume in Compose).
COPY . .
EXPOSE 6006
CMD ["pnpm", "exec", "storybook", "dev", "--host", "0.0.0.0", "--port", "6006", "--ci"]

FROM deps AS build
COPY . .
RUN pnpm run build && pnpm run build-storybook

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e AS runtime
ENV TZ=America/Bogota
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/storybook-static /usr/share/nginx/html
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/healthz"]
