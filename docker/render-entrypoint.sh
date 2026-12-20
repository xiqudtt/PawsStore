#!/bin/bash
set -euo pipefail

# Render provides PORT for the public web service.
PUBLIC_PORT="${PORT:-10000}"
API_PORT=3001
if [ "$API_PORT" = "$PUBLIC_PORT" ]; then
    API_PORT=3101
fi
export PUBLIC_PORT API_PORT
export HOST="${HOST:-127.0.0.1}"

# Some providers use ssl_mode; pg/Prisma expect sslmode.
if [ -n "${DATABASE_URL:-}" ]; then
    export DATABASE_URL="$(printf '%s' "$DATABASE_URL" | sed 's/ssl_mode=/sslmode=/g')"
fi

envsubst '${PUBLIC_PORT} ${API_PORT}' < /etc/nginx/render.conf.template > /etc/nginx/conf.d/default.conf

echo "[render] Applying database migrations..."
./node_modules/.bin/prisma migrate deploy

if [ "${SEED_ON_START:-true}" = "true" ]; then
    echo "[render] Ensuring demo data is present..."
    node dist/prisma/seed.js || echo "[render] Seed skipped; database may already be configured"
fi

echo "[render] Starting API on 127.0.0.1:${API_PORT}..."
PORT="$API_PORT" node dist/src/server.js &
api_pid=$!

healthy=0
for _ in $(seq 1 60); do
    if node -e "fetch('http://127.0.0.1:${API_PORT}/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"; then
        healthy=1
        break
    fi
    if ! kill -0 "$api_pid" 2>/dev/null; then
        echo "[render] API exited during startup" >&2
        exit 1
    fi
    sleep 1
done

if [ "$healthy" -ne 1 ]; then
    echo "[render] API did not become healthy in time" >&2
    exit 1
fi

echo "[render] Starting nginx on port ${PUBLIC_PORT}..."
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
