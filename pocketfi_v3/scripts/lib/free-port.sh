#!/usr/bin/env bash
# Stop Docker containers and host processes holding a TCP port (e.g. stale frontend).
free_listening_port() {
  local port="${1:?port required}"
  local label="127.0.0.1:${port}"

  echo "==> Ensure port ${port} is free"

  # Named PocketFi frontend containers from current or older deploys.
  for name in pocketfi_v3_frontend pocketfi_v2_frontend pocketfi_frontend; do
    if docker ps -a --format '{{.Names}}' | grep -qx "$name"; then
      echo "    Removing container ${name}"
      docker rm -f "$name" 2>/dev/null || true
    fi
  done

  # Any running container publishing this host port.
  local ids
  ids="$(docker ps -q --filter "publish=${port}" 2>/dev/null || true)"
  if [[ -n "$ids" ]]; then
    echo "    Stopping Docker containers on :${port}: ${ids}"
    docker stop ${ids} 2>/dev/null || true
    docker rm -f ${ids} 2>/dev/null || true
  fi

  while IFS= read -r cid; do
    [[ -z "$cid" ]] && continue
    echo "    Stopping container ${cid} bound to :${port}"
    docker stop "$cid" 2>/dev/null || true
    docker rm -f "$cid" 2>/dev/null || true
  done < <(
    docker ps --format '{{.ID}}\t{{.Ports}}' 2>/dev/null \
      | grep -E "(127\.0\.0\.1:${port}->|0\.0\.0\.0:${port}->|:${port}->)" \
      | cut -f1 \
      || true
  )

  # Legacy compose stacks that may still bind :3000 on the VM.
  local legacy
  for legacy in "${HOME}/Quantum-Finance/pocketfi_v2" "${HOME}/Quantum-Finance/pocketfi"; do
    if [[ -f "${legacy}/docker-compose.yml" ]]; then
      echo "    Stopping legacy stack in ${legacy}"
      (cd "$legacy" && docker compose down --remove-orphans 2>/dev/null) || true
    fi
  done

  if command -v ss >/dev/null 2>&1 && ss -tln 2>/dev/null | grep -q ":${port} "; then
    if command -v fuser >/dev/null 2>&1; then
      echo "    Killing host process listening on :${port}"
      sudo fuser -k "${port}/tcp" 2>/dev/null || true
      sleep 1
    elif command -v lsof >/dev/null 2>&1; then
      local pids
      pids="$(sudo lsof -t -iTCP:"${port}" -sTCP:LISTEN 2>/dev/null || true)"
      if [[ -n "$pids" ]]; then
        echo "    Killing PIDs on :${port}: ${pids}"
        sudo kill ${pids} 2>/dev/null || true
        sleep 1
      fi
    else
      echo "WARN: Port ${label} still in use; install fuser or lsof to auto-free it." >&2
    fi
  fi

  if command -v ss >/dev/null 2>&1 && ss -tln 2>/dev/null | grep -q ":${port} "; then
    echo "ERROR: Port ${label} is still in use after cleanup." >&2
    ss -tlnp 2>/dev/null | grep ":${port} " >&2 || true
    return 1
  fi

  echo "    Port ${port} is free"
}
