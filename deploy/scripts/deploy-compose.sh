#!/usr/bin/env bash
# Docker Compose CD script equivalent to deploy/ansible/tasks/compose.yml.
# Usage:
#   IMAGE_TAG=v1.2.0 ./deploy/scripts/deploy-compose.sh
#   ssh user@vps 'IMAGE_TAG=v1.2.0 REGISTRY_USERNAME=u REGISTRY_PASSWORD=p bash -s' < deploy/scripts/deploy-compose.sh

set -Eeuo pipefail
IFS=$'\n\t'

APP_NAME="${APP_NAME:-vue-admin}"
REGISTRY_URL="${REGISTRY_URL:-docker.cnb.cool}"
IMAGE_REPOSITORY="${IMAGE_REPOSITORY:-${REGISTRY_URL}/ailuoga/vue-admin}"
IMAGE_TAG="${IMAGE_TAG:-stable}"
REGISTRY_USERNAME="${REGISTRY_USERNAME:-}"
REGISTRY_PASSWORD="${REGISTRY_PASSWORD:-}"
COMPOSE_APP_DIR="${COMPOSE_APP_DIR:-/opt/${APP_NAME}}"
COMPOSE_PROJECT_NAME="${COMPOSE_PROJECT_NAME:-${APP_NAME}}"
COMPOSE_PRUNE_IMAGES="${COMPOSE_PRUNE_IMAGES:-true}"
COMPOSE_SOURCE_FILE="${COMPOSE_SOURCE_FILE:-}"

tmp_env=""
trap 'if [[ -n "${tmp_env}" ]]; then rm -f -- "${tmp_env}"; fi' EXIT

log() { printf '[deploy] %s\n' "$*" >&2; }
die() { printf '[deploy] ERROR / 错误: %s\n' "$*" >&2; exit 1; }

command -v docker >/dev/null 2>&1 || die "缺少 docker CLI / docker CLI is required"
docker compose version >/dev/null 2>&1 || die "缺少 docker compose v2 插件 / docker compose v2 plugin is required"
[[ "${IMAGE_REPOSITORY}${IMAGE_TAG}" != *$'\n'* && "${IMAGE_REPOSITORY}${IMAGE_TAG}" != *$'\r'* ]] \
  || die "IMAGE_REPOSITORY 与 IMAGE_TAG 不能包含换行符 / must be single-line values"

target_compose="${COMPOSE_APP_DIR}/docker-compose.yml"
source_compose=""
if [[ -n "${COMPOSE_SOURCE_FILE}" ]]; then
  [[ -f "${COMPOSE_SOURCE_FILE}" ]] || die "未找到 COMPOSE_SOURCE_FILE / not found: ${COMPOSE_SOURCE_FILE}"
  source_compose="${COMPOSE_SOURCE_FILE}"
elif [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  repo_compose="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)/../compose/docker-compose.yml"
  [[ -f "${repo_compose}" ]] && source_compose="${repo_compose}"
fi

log "1/7 确保部署目录存在 / Ensuring directory: ${COMPOSE_APP_DIR}"
install -d -m 0755 "${COMPOSE_APP_DIR}"

if [[ -n "${source_compose}" && ! "${source_compose}" -ef "${target_compose}" ]]; then
  log "2/7 同步 Compose 配置 / Syncing docker-compose.yml -> ${target_compose}"
  install -m 0644 "${source_compose}" "${target_compose}"
elif [[ -f "${target_compose}" ]]; then
  log "2/7 复用现有配置 / Reusing existing: ${target_compose}"
else
  die "仓库与目标目录均未找到 docker-compose.yml / No docker-compose.yml found in repo or ${target_compose}"
fi

log "3/7 写入镜像环境配置 / Writing ${COMPOSE_APP_DIR}/.env (${IMAGE_REPOSITORY}:${IMAGE_TAG})"
tmp_env="$(mktemp "${COMPOSE_APP_DIR}/.env.tmp.XXXXXX")"
printf 'APP_IMAGE=%s\nAPP_TAG=%s\n' "${IMAGE_REPOSITORY}" "${IMAGE_TAG}" >"${tmp_env}"
mv -f -- "${tmp_env}" "${COMPOSE_APP_DIR}/.env"
tmp_env=""

if [[ ! -e "${COMPOSE_APP_DIR}/.env.production" ]]; then
  log "4/7 创建空环境文件 / Creating empty ${COMPOSE_APP_DIR}/.env.production"
  install -m 0600 /dev/null "${COMPOSE_APP_DIR}/.env.production"
else
  log "4/7 保留现有环境文件 / Keeping existing ${COMPOSE_APP_DIR}/.env.production"
fi

if [[ -n "${REGISTRY_USERNAME}" && -n "${REGISTRY_PASSWORD}" ]]; then
  log "5/7 登录镜像仓库 / Logging in to registry: ${REGISTRY_URL}"
  (set +x; printf '%s\n' "${REGISTRY_PASSWORD}" | docker login "${REGISTRY_URL}" --username "${REGISTRY_USERNAME}" --password-stdin >/dev/null)
else
  log "5/7 跳过镜像仓库登录（未提供凭据） / Skipping registry login (credentials not provided)"
fi

log "6/7 拉取并启动服务 / Pulling and starting project '${COMPOSE_PROJECT_NAME}'"
docker compose -p "${COMPOSE_PROJECT_NAME}" -f "${target_compose}" up -d --pull always --remove-orphans --wait

case "${COMPOSE_PRUNE_IMAGES}" in
  [Tt][Rr][Uu][Ee] | 1 | [Yy][Ee][Ss])
    log "7/7 清理悬空镜像 / Pruning dangling container images"
    docker image prune -f
    ;;
  *)
    log "7/7 跳过镜像清理 / Skipping image prune (COMPOSE_PRUNE_IMAGES=${COMPOSE_PRUNE_IMAGES})"
    ;;
esac
