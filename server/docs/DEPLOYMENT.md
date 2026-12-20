# Деплой PawsStore API

Целевая схема продакшена:

```text
┌──────────────────────────────┐        HTTPS (CORS)        ┌─────────────────────────────────┐
│ GitHub Pages                 │  ───────────────────────▶  │ Koyeb (Docker, server/Dockerfile)│
│ https://xiqudtt.github.io/   │  Authorization: Bearer ... │ Fastify API :3000               │
│ PawsStore/                   │  ◀───────────────────────  │ /health, /docs                  │
└──────────────────────────────┘                            └───────┬──────────────┬──────────┘
                                                                    │              │
                                              ┌─────────────────────▼──┐      ┌────▼─────────────────┐
                                              │ Supabase PostgreSQL 15+│      │ Upstash Redis (TLS)   │
                                              │ DATABASE_URL           │      │ REDIS_URL=rediss://.. │
                                              └────────────────────────┘      └──────────────────────┘
                                                                    │
                                              ┌─────────────────────▼──────────────────────┐
                                              │ Supabase Storage (public bucket             │
                                              │ product-images) — POST /api/upload (admin)  │
                                              └─────────────────────────────────────────────┘
```

Для деплоя нужны аккаунты: **GitHub** (репозиторий `xiqudtt/PawsStore`), **Supabase** (PostgreSQL + Storage), **Upstash** (Redis) и **Koyeb** (API).

---

## 1. Supabase: PostgreSQL

1. Создайте проект в Supabase (регион ближе к пользователям/региону Koyeb, например Frankfurt).
2. Откройте **Project Settings → Database** и скопируйте строку подключения:
   - **Session pooler** (порт `5432`) или **Direct connection** (порт `5432`) — подходят для Prisma и миграций;
   - Transaction pooler (порт `6543`) для миграций не используйте.
3. Если в пароле есть спецсимволы (`@`, `#`, `/`, `:`, `%`), закодируйте их (`encodeURIComponent`). Добавьте `?sslmode=require`, если его нет в строке:

   ```text
   postgresql://postgres.<project-ref>:<url-encoded-password>@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require
   ```

4. Примените миграции и seed **с локальной машины** (однократно) либо доверьте миграции entrypoint'у контейнера при первом деплое (он выполняет `prisma migrate deploy`). Seed через entrypoint не запускается — его нужно вызвать отдельно.

   ```bash
   cd server
   export DATABASE_URL="postgresql://...:5432/postgres?sslmode=require"

   npm ci
   npm run prisma:deploy
   npm run db:seed     # опционально: демо-товары, admin/customer, SAVE10

   # В Koyeb после деплоя (один раз, из консоли сервиса):
   # node dist/prisma/seed.js
   ```

   В продакшене обязательно задайте свои `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` (или не запускайте seed с демо-паролями).

5. Проверьте подключение:

   ```bash
   psql "$DATABASE_URL" -c "\dt"
   ```

   Должны быть таблицы `users`, `products`, `carts`, `cart_items`, `promo_codes` и служебные таблицы Prisma (`_prisma_migrations`).

## 2. Supabase: Storage для изображений

Нужен только для `POST /api/upload`. Без него API работает, а загрузка отвечает `503`.

1. **Storage → Create bucket**:
   - имя: `product-images` (или своё значение для `SUPABASE_STORAGE_BUCKET`);
   - **Public bucket: включено** — изображения отдаются по публичному URL без подписи.
2. При желании ограничьте размер и MIME-типы (JPEG, PNG, WebP, GIF) в настройках bucket — сервер дополнительно проверяет их сам.
3. **Project Settings → API**:
   - `SUPABASE_URL` = `https://<project-ref>.supabase.co`;
   - `SUPABASE_KEY` = секретный ключ (`service_role` / `sb_secret_...`). **Никогда не используйте здесь `anon`/публичный ключ и не передавайте этот ключ во фронтенд.**
4. Код загрузки сам формирует путь `YYYY/MM/<uuid>.<ext>`, файлы попадают в bucket, а в ответе возвращается публичный URL (`.../storage/v1/object/public/product-images/...`).

## 3. Upstash: Redis

1. Создайте базу данных в Upstash Redis (регион рядом с Koyeb, например `eu-central-1`).
2. Скопируйте **TLS**-строку подключения из раздела Connect:

   ```text
   rediss://default:<password>@<endpoint>.upstash.io:6379
   ```

3. `REDIS_URL` должен начинаться с `rediss://` (TLS). Обычный `redis://` без TLS для Upstash не подойдёт.
4. Проверка:

   ```bash
   redis-cli -u "$REDIS_URL" ping   # PONG
   ```

   Кэш каталога использует ключи `products:*` с TTL `CACHE_TTL_SECONDS` (60–120 с) и инвалидацию через `SCAN` + `DEL`. Если Redis временно недоступен, API продолжает отвечать (кэш отключается, `GET /health` возвращает `200` со `status: "degraded"`).

## 4. Koyeb: API из Dockerfile

Сервис собирается из `server/Dockerfile` (multi-stage `deps → build → runtime`, запуск от пользователя `node`, entrypoint применяет миграции и стартует `node dist/src/server.js`).

1. **Create Service → GitHub**:
   - репозиторий: `xiqudtt/PawsStore`;
   - ветка: `main` (автодеплой при пуше);
   - builder: **Dockerfile**;
   - **Work directory**: `server` (тогда Dockerfile — `server/Dockerfile`, а контекст сборки — папка `server/`). Если поле work directory недоступно, укажите Dockerfile path `server/Dockerfile` и убедитесь, что контекст сборки — корень репозитория (в Dockerfile пути относительные, поэтому предпочтителен вариант с work directory `server`).
2. **Ports**: HTTP-порт `3000` (внутренний порт контейнера, `EXPOSE 3000`). В переменных окружения задайте `PORT=3000`, `HOST=0.0.0.0`.
3. **Health check**: HTTP `GET /health`, ожидаемый статус `200` (при недоступной БД health вернёт `503`, и Koyeb не пустит трафик на нездоровый инстанс).
4. **Environment variables** (Environment → Add):

   | Переменная | Значение |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `PORT` | `3000` |
   | `HOST` | `0.0.0.0` |
   | `LOG_LEVEL` | `info` |
   | `DATABASE_URL` | строка подключения Supabase PostgreSQL (`...?sslmode=require`) |
   | `REDIS_URL` | `rediss://default:<password>@<endpoint>.upstash.io:6379` |
   | `CACHE_TTL_SECONDS` | `90` |
   | `JWT_SECRET` | случайная строка ≥ 32 символов (`openssl rand -hex 32`) |
   | `JWT_EXPIRES_IN` | `7d` |
   | `BCRYPT_ROUNDS` | `10` |
   | `CORS_ORIGIN` | `http://localhost:5173,http://127.0.0.1:5173,https://xiqudtt.github.io` |
   | `SUPABASE_URL` | `https://<project-ref>.supabase.co` (если нужен upload) |
   | `SUPABASE_KEY` | секретный ключ Supabase (только на сервере!) |
   | `SUPABASE_STORAGE_BUCKET` | `product-images` |
   | `MAX_UPLOAD_MB` | `5` |

   `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `SEED_*` в Koyeb не нужны (это переменные локального compose и seed).

5. **Deploy**. При старте контейнера в логах будет:

   ```text
   [entrypoint] Applying database migrations (prisma migrate deploy)...
   ...
   [entrypoint] Starting: node dist/src/server.js
   ```

   После первого успешного деплоя (по желанию) выполните seed из **Console** сервиса в Koyeb:

   ```bash
   node dist/prisma/seed.js
   ```

6. **Проверка**:

   ```bash
   API=https://<your-service>.koyeb.app

   curl -s $API/health
   # {"status":"ok","timestamp":"...","uptime_seconds":...,"checks":{"database":"up","redis":"up"}}

   curl -s $API/api/products?limit=2
   curl -s -o /dev/null -w "%{http_code}\n" $API/docs        # 200 (Swagger UI)
   ```

   Полный smoke-тест против продакшена (создаёт временного пользователя и товары, удаляет товары в конце):

   ```bash
   cd server
   API_URL=$API ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run test:smoke
   ```

## 5. CORS и фронтенд на GitHub Pages

- В `CORS_ORIGIN` обязательно должен быть Origin фронтенда: `https://xiqudtt.github.io` (схема + домен, **без пути** `/PawsStore/`). Для локальной разработки добавьте `http://localhost:5173,http://127.0.0.1:5173`.
- Разрешённые заголовки запроса: `Content-Type`, `Authorization`; фронтенду доступен заголовок ответа `X-Cache` (`exposedHeaders`).
- Методы: `GET, HEAD, POST, PATCH, PUT, DELETE, OPTIONS`; preflight `OPTIONS` обрабатывается автоматически.
- Адрес API для фронтенда: `https://<your-service>.koyeb.app`. На фронтенде его удобно хранить в `VITE_API_URL` (например, в `.env.production` или через GitHub Actions secret) и собирать/публиковать через `npm run deploy` (`gh-pages -d dist`) из корня репозитория.
- Запросы с JWT отправляйте с заголовком `Authorization: Bearer <token>`; токен храните на стороне клиента (например, `localStorage`) и обрабатывайте `401` (истёк срок / невалидный токен) как разлогин.

## 6. Обновления и откаты

- Обычное обновление: merge/пуш в `main` → Koyeb пересобирает образ и перезапускает сервис; `prisma migrate deploy` применит новые миграции автоматически.
- Миграции должны быть обратно совместимыми (сначала добавить колонку/таблицу, задеплоить код, потом удалять старое) — тогда откат к предыдущему образу не сломает БД.
- Откат в Koyeb: Deployments → выбрать предыдущее успешное развёртывание → **Redeploy**.
- Смена секретов (`JWT_SECRET`, `SUPABASE_KEY`, пароль БД/Redis): обновите переменные в Koyeb и перезапустите сервис. Смена `JWT_SECRET` инвалидирует все выданные токены.

## 7. Чек-лист перед сдачей

- [ ] Supabase PostgreSQL создан, миграции применены (`_prisma_migrations` содержит `20261220120000_init`).
- [ ] Bucket `product-images` публичный, `POST /api/upload` возвращает `201` с публичным URL (если включён upload).
- [ ] Upstash Redis доступен по `rediss://`, `GET /api/products` дважды подряд даёт `X-Cache: MISS`, затем `HIT`.
- [ ] Koyeb: health check `/health` зелёный, Swagger открывается по `https://<service>.koyeb.app/docs`.
- [ ] `CORS_ORIGIN` содержит `https://xiqudtt.github.io` и локальный Vite.
- [ ] `JWT_SECRET` — уникальная случайная строка ≥ 32 символов (не значение из `.env.example`).
- [ ] `POST /api/cart/apply-promo` с неверным кодом возвращает `400` и `message: "Неверный промокод"`; `SAVE10` даёт скидку 10%.
- [ ] Роль `customer` получает `403` на `POST/PATCH/DELETE /api/products` и `POST /api/upload`.
- [ ] Smoke-тест `npm run test:smoke` проходит против продакшен-URL.
