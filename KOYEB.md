# Деплой PawsStore на Koyeb через Docker

Проект собирается в **один Docker-контейнер**:

- `nginx` отдаёт React-фронтенд и проксирует `/api`, `/health`, `/docs` на API;
- Fastify API слушает внутренний порт `127.0.0.1:3001`;
- PostgreSQL и Redis подключаются снаружи через `DATABASE_URL` и `REDIS_URL`;
- миграции Prisma и демо-сид выполняются при старте (идемпотентно).

Локальный `docker-compose.yml` не меняется и остаётся для разработки.

## 1. Подготовьте репозиторий

Все изменения должны быть закоммичены и запушены в GitHub (Koyeb собирает из Git):

```bash
git add .
git commit -m "Add Koyeb Docker deployment"
git push
```

## 2. Создайте базу данных

В Koyeb: **Databases → Create Database Service**.

- Region: тот же регион, где будет web-сервис (например, `fra`).
- Engine: PostgreSQL 16.
- После создания откройте **Connection Details** и скопируйте connection string.

В конец строки добавьте `?sslmode=require` (если Koyeb показывает `ssl_mode`, entrypoint автоматически нормализует его в `sslmode`).

Пример:

```text
postgres://koyeb-adm:PASSWORD@ep-xxxx.eu-central-1.pg.koyeb.app/koyebdb?sslmode=require
```

## 3. Создайте Redis

Есть два простых варианта:

### Вариант A — Upstash Redis (рекомендуется)

Создайте Redis в Upstash с TLS и скопируйте **Redis URL** в формате:

```text
rediss://default:PASSWORD@host:6379
```

### Вариант B — Redis как сервис в Koyeb

Создайте отдельный Redis-сервис в том же App, откройте порт `6379` **только во внутренней сети** (без публичного TCP proxy) и используйте private domain:

```text
redis://redis.<app-name>.internal:6379
```

Если Redis недоступен, API всё равно запустится, но кэш каталога будет отключён. Для продакшена Redis нужен.

## 4. Сгенерируйте JWT_SECRET

Секрет должен быть не короче 32 символов:

```bash
openssl rand -hex 32
```

## 5. Создайте Web Service в Koyeb

1. **Create Web Service → GitHub**.
2. Выберите репозиторий `PawsStore` и ветку `main`.
3. Builder: **Dockerfile**.
4. Dockerfile location: `Dockerfile.koyeb`.
5. Exposed ports: `80` с типом `http`. Koyeb автоматически задаст `PORT=80` (это самый маленький открытый порт) — entrypoint подхватит его и поднимет nginx именно на нём. **Не задавайте `PORT` вручную.**
6. Health check: `GET /health` на порту `80`.
7. Добавьте environment variables:

| Переменная | Значение |
| --- | --- |
| `DATABASE_URL` | строка из шага 2 с `?sslmode=require` |
| `REDIS_URL` | строка из шага 3 |
| `JWT_SECRET` | значение из шага 4 |
| `CORS_ORIGIN` | `https://{{ KOYEB_PUBLIC_DOMAIN }}` |
| `SEED_ON_START` | `true` |

Необязательно:

| Переменная | Значение по умолчанию |
| --- | --- |
| `LOG_LEVEL` | `info` |
| `CACHE_TTL_SECONDS` | `90` (допустимо 60–120) |
| `SUPABASE_URL` / `SUPABASE_KEY` | пусто |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | `admin@pawsstore.dev` / `Admin123!` |
| `SEED_CUSTOMER_EMAIL` / `SEED_CUSTOMER_PASSWORD` | `customer@pawsstore.dev` / `Customer123!` |

`VITE_API_URL` и `PORT` задавать **не нужно**: фронтенд обращается к API по тому же домену через `/api`, а порт публичного listener'а Koyeb определяет сам.

Нажмите **Deploy**.

## 6. Проверка

После появления публичного домена `https://<app>.koyeb.app`:

```bash
curl https://<app>.koyeb.app/health
curl "https://<app>.koyeb.app/api/products?limit=2"
curl https://<app>.koyeb.app/docs
```

Откройте `https://<app>.koyeb.app/` — должен отобразиться магазин в стиле Figma.

Демо-данные:

- `admin@pawsstore.dev` / `Admin123!`
- `customer@pawsstore.dev` / `Customer123!`
- промокод `SAVE10`

## 7. Деплой через CLI (альтернатива UI)

```bash
koyeb login

koyeb deploy . pawsstore/pawsstore \
  --archive-builder docker \
  --archive-docker-dockerfile Dockerfile.koyeb \
  --env DATABASE_URL='postgres://user:password@host/koyebdb?sslmode=require' \
  --env REDIS_URL='rediss://default:password@host:6379' \
  --env JWT_SECRET='PASTE_32_BYTE_SECRET_HERE' \
  --env 'CORS_ORIGIN=https://{{ KOYEB_PUBLIC_DOMAIN }}' \
  --env SEED_ON_START=true
```

Если CLI не подхватит порт из `EXPOSE 80`, добавьте `--port 80:http --route /:80` (в зависимости от версии CLI флаги могут называться `--ports` / `--routes`; проверьте `koyeb deploy --help`). Не передавайте `--env PORT=...`.

Логи:

```bash
koyeb service logs pawsstore/pawsstore
```

## Важные замечания

- `DATABASE_URL` и `REDIS_URL` — секреты. Не коммитьте их в репозиторий.
- При первом деплое оставьте `min-scale = 1`, чтобы сид не выполнялся параллельно на нескольких инстансах.
- `SEED_ON_START` можно поставить `false` после первого успешного деплоя.
- Локальный запуск остаётся прежним: `docker compose up -d --build`.
