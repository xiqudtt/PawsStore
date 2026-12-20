# syntax=docker/dockerfile:1
# Render: one web service = nginx (public PORT) + Fastify API (internal port).
# PostgreSQL and Redis are external managed services via DATABASE_URL / REDIS_URL.
# Local development still uses docker-compose.yml.

FROM node:24-bookworm-slim AS frontend-build
WORKDIR /frontend

COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

COPY index.html vite.config.js eslint.config.js ./
COPY src ./src
COPY public ./public

ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM node:24-bookworm-slim AS backend-build
WORKDIR /api
ENV NODE_ENV=development

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY server/package.json server/package-lock.json ./
COPY server/prisma.config.ts ./
COPY server/prisma ./prisma
RUN npm ci --no-audit --no-fund

COPY server/tsconfig.json server/tsconfig.build.json ./
COPY server/src ./src
RUN npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production \
    HOST=127.0.0.1 \
    LOG_LEVEL=info \
    CACHE_TTL_SECONDS=90 \
    SEED_ON_START=true \
    SUPABASE_STORAGE_BUCKET=product-images \
    MAX_UPLOAD_MB=5

RUN apt-get update -y \
    && apt-get install -y --no-install-recommends nginx openssl ca-certificates gettext-base \
    && rm -rf /var/lib/apt/lists/* \
    && rm -f /etc/nginx/sites-enabled/default \
    && mkdir -p /var/cache/nginx /var/log/nginx

COPY server/package.json server/package-lock.json server/prisma.config.ts ./
COPY server/prisma ./prisma
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --from=backend-build /api/dist ./dist
COPY --from=frontend-build /frontend/dist /usr/share/nginx/html

COPY nginx.render.conf.template /etc/nginx/render.conf.template
COPY docker/render-entrypoint.sh /usr/local/bin/render-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/render-entrypoint.sh \
    && chmod +x /usr/local/bin/render-entrypoint.sh

EXPOSE 80
ENTRYPOINT ["render-entrypoint.sh"]
