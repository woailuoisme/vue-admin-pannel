# syntax=docker/dockerfile:1

ARG BUN_VERSION=1.4-alpine
ARG NGINX_VERSION=1.31-alpine-slim

FROM --platform=$BUILDPLATFORM oven/bun:${BUN_VERSION} AS builder
WORKDIR /app

COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile --ignore-scripts

ENV NODE_ENV=production \
    VITE_APP_TITLE=Dashboard \
    VITE_API_BASE_URL=/v1 \
    VITE_ENABLE_MOCK=true

COPY index.html vite.config.ts env.d.ts tsconfig.json tsconfig.app.json tsconfig.node.json tsconfig.vitest.json ./
COPY project.inlang ./project.inlang
COPY messages ./messages
COPY public ./public
COPY src ./src

RUN bun run --bun i18n:compile && bun run --bun vite build

FROM nginxinc/nginx-unprivileged:${NGINX_VERSION} AS runner

ARG APP_VERSION=dev
ARG GIT_COMMIT=unknown
ARG BUILD_DATE=unknown

ENV APP_VERSION=${APP_VERSION} \
    GIT_COMMIT=${GIT_COMMIT} \
    BUILD_DATE=${BUILD_DATE}

LABEL org.opencontainers.image.version="${APP_VERSION}" \
      org.opencontainers.image.revision="${GIT_COMMIT}" \
      org.opencontainers.image.created="${BUILD_DATE}"

COPY --chown=101:101 nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder --chown=101:101 /app/dist /usr/share/nginx/html

USER 101

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD ["wget", "-q", "--spider", "http://127.0.0.1:8080/healthz"]

CMD ["nginx", "-g", "daemon off;"]
