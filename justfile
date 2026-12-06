# Project task runner (https://just.systems)

set shell := ["bash", "-euo", "pipefail", "-c"]

ansible_dir := justfile_directory() + "/deploy/ansible"
hosts_file := ansible_dir + "/inventory/hosts.yml"
vault_file := ansible_dir + "/inventory/group_vars/vault.yml"
playbook := ansible_dir + "/deploy.yml"

export ANSIBLE_CONFIG := ansible_dir + "/ansible.cfg"

# List available recipes
default:
  @just --list

# Run unit tests once (pass extra Vitest args if needed)
test-unit *args="":
  bun run test:unit --run {{args}}

# Initialize untracked hosts.yml and encrypted vault.yml from examples
ansible-init:
  #!/usr/bin/env bash
  set -euo pipefail
  [ -f "{{hosts_file}}" ] || { cp "{{ansible_dir}}/inventory/hosts.example.yml" "{{hosts_file}}"; echo "Created {{hosts_file}}"; }
  [ -f "{{vault_file}}" ] || { cp "{{ansible_dir}}/inventory/group_vars/vault.yml.example" "{{vault_file}}"; ansible-vault encrypt "{{vault_file}}"; }

# Validate Ansible playbook syntax and lint rules
ansible-lint:
  ansible-playbook -i "{{ansible_dir}}/inventory/hosts.example.yml" "{{playbook}}" --syntax-check
  ansible-lint --config-file "{{ansible_dir}}/.ansible-lint" "{{ansible_dir}}"

# Deploy vue-admin to Docker Compose VPS hosts
deploy-compose tag="stable" *args="":
  @just _playbook "--tags compose" "{{tag}}" {{args}}

# Deploy vue-admin to K3s cluster
deploy-k3s tag="stable" *args="":
  @just _playbook "--tags k3s" "{{tag}}" {{args}}

# Deploy vue-admin to all targets (Compose + K3s)
deploy tag="stable" *args="":
  @just _playbook "" "{{tag}}" {{args}}

# Dry-run deployment without applying changes (--check --diff)
deploy-check tag="stable" *args="":
  @just _playbook "--check --diff" "{{tag}}" {{args}}

# Manage encrypted Ansible Vault (action: edit|view|encrypt|rekey)
vault action="edit":
  ansible-vault {{action}} "{{vault_file}}"

_playbook flags="" tag="stable" *args="":
  ansible-playbook "{{playbook}}" {{flags}} -e "image_tag={{tag}}" {{args}}
