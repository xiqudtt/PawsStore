#!/bin/bash
set -euo pipefail

# Koyeb always defines PORT and sets it to the lowest exposed port (80 here).
# nginx must listen there; the API gets a separate internal port to avoid a bind conflict.
PUBLIC_PORT="${PORT:-80}"
API_PORT=3001
if [ "$API_PORT" = "$PUBLIC_PORT" ]; then
    API_PORT=3101
fi
export PUBLIC_PORT API_PORT
export HOST="${HOST:-127.0.0.1}"

# Koyeb guides sometimes use ssl_mode; pg/Prisma expect sslmode.
if [ -n "${DATABASE_URL:-}" ]; then
    export DATABASE_URL="$(printf '%s' "$DATABASE_URL" | sed 's/ssl_mode=/sslmode=/g')"
fi

envsubst '${PUBLIC_PORT} ${API_PORT}' < /etc/nginx/koyeb.conf.template > /etc/nginx/conf.d/default.conf

echo "[koyeb] Applying database migrations..."
./node_modules/.bin/prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
    echo "[koyeb] Ensuring demo data is present..."
    node dist/prisma/seed.js || echo "[koyeb] Seed skipped; database may already be configured"
fi

echo "[koyeb] Starting API on 127.0.0.1:${API_PORT}..."
PORT="$API_PORT" node dist/src/server.js &
api_pid=$!

healthy=0
for _ in $(seq 1 60); do
    if node -e "fetch('http://127.0.0.1:${API_PORT}/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"; then
        healthy=1
        break
    fi
    if ! kill -0 "$api_pid" 2>/dev/null; then
        echo "[koyeb] API exited during startup" >&2
        exit 1
    fi
    sleep 1
done

if [ "$healthy" -ne 1 ]; then
    echo "[koyeb] API did not become healthy in time" >&2
    exit 1
fi

echo "[koyeb] Starting nginx on port ${PUBLIC_PORT}..."
nginx -g 'daemon off;' &
nginx_pid=$!

shutdown() {
    trap - TERM INT EXIT
    kill -TERM "$nginx_pid" 2>/dev/null || true
    kill -TERM "$api_pid" 2>/dev/null || true
    wait "$nginx_pid" 2>/dev/null || true
    wait "$api_pid" 2>/dev/null || true
}
trap shutdown TERM INT EXIT

set +e
wait -n "$api_pid" "$nginx_pid"
status=$?
set -e
exit "$status"
