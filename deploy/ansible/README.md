# Ansible CD (`deploy/ansible`)

面向 `vue-admin` 的纯 CD 发布编排，统一复用仓库内现有的 [docker-compose.prd.yml](../compose/docker-compose.prd.yml) 与 [deploy/helm](../helm)，零冗余模板、零第三方 Collection 依赖（仅需 `ansible-core`）。

## 目录结构

```text
deploy/ansible/
├── ansible.cfg                       # SSH multiplexing、pipelining、默认 inventory
├── .ansible-lint                     # Lint 规则
├── deploy.yml                        # 统一发布入口（compose / k3s 双 play）
├── inventory/
│   ├── hosts.example.yml             # 主机分组示例（复制为 hosts.yml，已 gitignore）
│   └── group_vars/
│       ├── all.yml                   # 公共镜像仓库与默认 tag
│       ├── compose.yml               # VPS Compose 部署目录与健康检查配置
│       ├── k3s.yml                   # K3s 命名空间与 Helm values 覆盖
│       └── vault.yml.example         # 凭据模板（复制为 vault.yml 并使用 ansible-vault 加密）
└── tasks/
    ├── compose.yml                   # Compose VPS 发布与 /healthz 校验
    └── k3s.yml                       # K3s SSH 同步 Helm Chart 并执行 --atomic 发布
```

## 首次准备

1. 生成真实主机清单（已被 `.gitignore` 忽略，不会误提交）：

   ```bash
   cp deploy/ansible/inventory/hosts.example.yml deploy/ansible/inventory/hosts.yml
   ```

2. （可选）如需私有镜像拉取凭据，创建并加密 Vault 文件：

   ```bash
   cp deploy/ansible/inventory/group_vars/vault.yml.example deploy/ansible/inventory/group_vars/vault.yml
   ansible-vault encrypt deploy/ansible/inventory/group_vars/vault.yml
   ```

3. 确保目标主机满足前置条件：
   - **Compose VPS**：已安装 `docker` 与 `docker compose` v2，且存在外部网络 `frontend`（`docker network create frontend`）。
   - **K3s Master**：已安装 `helm` v3 与 `kubectl`，SSH 用户可读 `/etc/rancher/k3s/k3s.yaml`。

## 日常发布与回滚

在 `deploy/ansible` 目录下执行：

```bash
# 全量发布默认 :stable 标签（若使用了 vault.yml，追加 --ask-vault-pass）
ansible-playbook deploy.yml

# 仅发布到 Docker Compose VPS（指定版本标签）
ansible-playbook deploy.yml --tags compose -e image_tag=v1.2.0

# 仅发布到 K3s 集群（指定版本标签）
ansible-playbook deploy.yml --tags k3s -e image_tag=v1.2.0

# 回滚到指定历史版本（Compose 与 K3s 通用）
ansible-playbook deploy.yml -e image_tag=v1.1.0
```

> **说明**：K3s 端通过 `helm upgrade --install --atomic --wait` 发布，若新 Pod 未通过 `/healthz` 就绪探针，Helm 会自动原子回滚；Compose 端通过 `docker compose up -d --wait` 等待容器健康检查通过，并执行容器内 `/healthz` 验证。
