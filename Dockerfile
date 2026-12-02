# syntax=docker/dockerfile:1

ARG BUN_VERSION=1.4-alpine
ARG NGINX_VERSION=1.31-alpine-slim

# =============================================================================
# Stage 1: 依赖安装阶段 (锁定构建机原生平台，利用 Bun 锁文件与 BuildKit 缓存)
# =============================================================================
FROM --platform=$BUILDPLATFORM oven/bun:${BUN_VERSION} AS deps
WORKDIR /app

COPY package.json bun.lock ./
RUN --mount=type=cache,target=/root/.bun/install/cache \
    bun install --frozen-lockfile

# =============================================================================
# Stage 2: 静态产物构建阶段 (Vue 3 + Vite；类型检查与单测由 lefthook 保障)
# =============================================================================
FROM --platform=$BUILDPLATFORM oven/bun:${BUN_VERSION} AS builder
WORKDIR /app

ARG VITE_API_BASE_URL=/v1
ARG VITE_ENABLE_MOCK=true

ENV NODE_ENV=production \
    VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_ENABLE_MOCK=${VITE_ENABLE_MOCK}

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN bun run --bun vite build

# =============================================================================
# Stage 3: 生产运行阶段 (非特权 Nginx 静态托管)
# =============================================================================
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
