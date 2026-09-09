#!/usr/bin/env bash
# Resolve docker compose vs legacy docker-compose on the VM.

docker_compose() {
  if docker compose version >/dev/null 2>&1; then
    docker compose "$@"
    return
  fi
  if command -v docker-compose >/dev/null 2>&1; then
    docker-compose "$@"
    return
  fi
  echo "ERROR: Docker Compose is not installed." >&2
  echo "On the VM run: sudo apt-get update && sudo apt-get install -y docker-compose-plugin" >&2
  echo "Or: ./deploy/host-setup-debian.sh" >&2
  exit 1
}

ensure_docker_compose() {
  if docker compose version >/dev/null 2>&1; then
    return 0
  fi
  if command -v docker-compose >/dev/null 2>&1; then
    return 0
  fi
  if command -v apt-get >/dev/null 2>&1; then
    echo "==> Installing Docker Compose plugin"
    sudo apt-get update
    sudo apt-get install -y docker-compose-plugin || sudo apt-get install -y docker-compose
  fi
  docker_compose version >/dev/null 2>&1 || docker-compose version >/dev/null 2>&1
}
