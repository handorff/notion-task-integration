#!/usr/bin/env bash
set -euo pipefail

project_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
secret_file="$project_root/.env.tunnel"
tunnel_client="$project_root/.tools/tunnel-client-v0.0.10/tunnel-client"

if [[ ! -x "$tunnel_client" ]]; then
  echo "tunnel-client is not installed at $tunnel_client" >&2
  exit 1
fi

if [[ ! -f "$secret_file" ]]; then
  echo "Create .env.tunnel from .env.tunnel.example and add the runtime API key." >&2
  exit 1
fi

set -a
# shellcheck disable=SC1090
source "$secret_file"
set +a

if [[ -z "${CONTROL_PLANE_API_KEY:-}" ]]; then
  echo "CONTROL_PLANE_API_KEY is missing from .env.tunnel." >&2
  exit 1
fi

exec "$tunnel_client" "$@"
