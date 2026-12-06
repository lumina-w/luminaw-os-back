# syntax=docker/dockerfile:1
# luminaw-os-front image: the built SPA served by an unprivileged nginx.
# Stages:
#   build    pnpm install from the lockfile, then `pnpm build` into dist/
#   runtime  nginx on 8080 serving dist/ with the SPA fallback; the default target
# @lumina-w/w-ui comes from GitHub Packages: CD passes a read token as the
# build secret `npm_token`, which never lands in a layer.

FROM node:24-bookworm-slim@sha256:f3690d9da7fcdea20facb2f14f08cbd0f6e442164d8b4bae44f11e850597b48f AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN --mount=type=secret,id=npm_token,env=NODE_AUTH_TOKEN \
    --mount=type=cache,target=/root/.local/share/pnpm/store \
    printf '@lumina-w:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=%s\n' "$NODE_AUTH_TOKEN" > .npmrc \
    && pnpm install --frozen-lockfile \
    && rm .npmrc
COPY . .
RUN pnpm build

FROM nginxinc/nginx-unprivileged:1.31-alpine@sha256:b5047b9b76845eac124358373c6852377c52e4b05834a47647e955dd91cb8f1e AS runtime
COPY deploy/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
