# PawsStore API

Бэкенд и REST API интернет-магазина товаров для животных **PawsStore** Самодостаточный сервис в папке `server/`: Fastify + TypeScript, PostgreSQL 15+, Prisma ORM, Redis, JWT + RBAC, Supabase Storage, Swagger, Docker (multi-stage) и `docker-compose`.

Фронтенд (React + Vite, GitHub Pages: <https://xiqudtt.github.io/PawsStore/>) работает с API по CORS.

---

## Содержание

- [Возможности](#возможности)
- [Стек](#стек)
- [Структура проекта](#структура-проекта)
- [Быстрый старт (Docker Compose)](#быстрый-старт-docker-compose)
- [Локальный запуск](#локальный-запуск)
- [Переменные окружения](#переменные-окружения)
- [Демо-данные (seed)](#демо-данные-seed)
- [API](#api)
- [Кэширование каталога](#кэширование-каталога)
- [База данных](#база-данных)
- [Тесты и проверки](#тесты-и-проверки)
- [Swagger](#swagger)
- [Деплой](#деплой)
- [Git Flow](#git-flow)

---

## Возможности

- **Аутентификация и RBAC**: регистрация и вход по email/паролю, пароли хранятся как bcrypt-хеши, доступ по JWT (`Authorization: Bearer <token>`), роли `customer` и `admin`.
- **Каталог товаров**: пагинация (`page`, `limit`), поиск без учёта регистра по `title` **или** `description` на уровне БД (`ILIKE` через Prisma `contains` + `mode: 'insensitive'`), фильтры `min_price`, `max_price`, `min_rating`, сортировка `sort_by=price|title` и `order=asc|desc`.
- **Кэширование в Redis**: ответы каталога и карточек товара кэшируются на `CACHE_TTL_SECONDS` (60–120 с), ключи `products:...`, заголовок `X-Cache: HIT|MISS`. Любая мутация товара (create/update/delete) инвалидирует все ключи `products:*`. При недоступности Redis API продолжает работать (деградированный режим).
- **Корзина на сервере**: одна корзина на пользователя, добавление/изменение/удаление позиций, проверка остатков (`stock_quantity`), каскадное удаление позиций при удалении товара (`ON DELETE CASCADE`), промокоды (только активные, `discount_percentage`).
- **Администрирование товаров**: создание, частичное обновление и удаление товаров только для роли `admin`. У товара минимум 3 изображения (проверяется и схемой API, и CHECK-ограничением БД).
- **Загрузка изображений** (опционально): `POST /api/upload` в публичный bucket Supabase Storage, только `admin`.
- **Документация**: OpenAPI 3.0 + Swagger UI на `/docs` (корень `/` перенаправляет на `/docs`), файл `api.http` с примерами всех запросов.
- **Инфраструктура**: multi-stage `Dockerfile` (запуск от непривилегированного пользователя `node`), `docker-compose.yml` с `app`, `postgres:16-alpine`, `redis:7-alpine`, healthchecks и именованными томами.

## Стек

| Слой | Технологии |
| --- | --- |
| Runtime | Node.js 24 LTS (требуется `>= 22.12`), TypeScript 5.9, ESM |
| Web | Fastify 5, `@fastify/cors`, `@fastify/jwt`, `@fastify/multipart`, `@fastify/swagger` + `@fastify/swagger-ui`, встроенный Ajv (JSON Schema) |
| БД | PostgreSQL 15+ (в compose — 16), Prisma 7 (`@prisma/client` + `@prisma/adapter-pg`) |
| Кэш | Redis 7 (`ioredis`) |
| Auth | JWT (`@fastify/jwt`), bcrypt (`bcryptjs`) |
| Файлы | Supabase Storage (`@supabase/supabase-js`) |
| Тесты | Vitest (unit), `tsx` (E2E smoke) |
| Инфраструктура | Docker (multi-stage), Docker Compose |

## Структура проекта

```text
server/
├── prisma/
│   ├── schema.prisma                 # User, Product, Cart, CartItem, PromoCode (snake_case в БД)
│   ├── migrations/
│   │   └── 20261220120000_init/      # SQL первой миграции + CHECK-ограничения
│   └── seed.ts                       # Идемпотентный seed: пользователи, промокоды, 16 товаров
├── scripts/
│   └── smoke-test.ts                 # E2E-проверка запущенного API
├── src/
│   ├── app.ts                        # Сборка Fastify: CORS, Swagger, multipart, ошибки, роуты
│   ├── server.ts                     # Точка входа, graceful shutdown
│   ├── config/env.ts                 # Валидация переменных окружения
│   ├── plugins/                      # prisma, redis, auth (JWT+RBAC), swagger
│   ├── middleware/                   # authenticate, requireRole
│   ├── routes/                       # auth, products, cart, upload, health
│   ├── services/                     # auth, product, catalog-cache, cart, storage
│   ├── schemas/                      # JSON Schema запросов/ответов (источник OpenAPI)
│   ├── types/                        # типы JWT и расширения Fastify
│   ├── utils/                        # ошибки, деньги (центы), ключи кэша, сериализация
├── tests/                            # unit-тесты (Vitest): деньги, ключи кэша, сериализация, env
├── docs/
│   ├── DEPLOYMENT.md                 # Деплой: Supabase, Upstash Redis, Koyeb, GitHub Pages
│   └── GIT_FLOW.md                   # Пошаговый план коммитов по Git Flow
├── api.http                          # Примеры HTTP-запросов для VS Code REST Client / JetBrains
├── .env.example                      # Шаблон окружения (коммитится)
├── Dockerfile                        # multi-stage: deps → build → runtime (USER node)
├── docker-entrypoint.sh              # `prisma migrate deploy` перед стартом
├── docker-compose.yml                # app + postgres + redis + тома + healthchecks
├── prisma.config.ts                  # Конфигурация Prisma 7 (migrations + seed)
├── vitest.config.ts
└── package.json
```

## Быстрый старт (Docker Compose)

Требуется Docker Desktop / Docker Engine с плагином Compose.

```bash
cd server

# 1. Создать .env и сгенерировать секрет JWT
cp .env.example .env
# Linux/macOS:
sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -hex 32)|" .env
# Windows PowerShell:
# (Get-Content .env) -replace '^JWT_SECRET=.*', "JWT_SECRET=$(-join ((48..57)+(97..102) | Get-Random -Count 64 | % {[char]$_}))" | Set-Content .env

# 2. Собрать и запустить приложение, PostgreSQL 16 и Redis 7
docker compose up -d --build

# 3. Применить миграции (выполняется автоматически entrypoint'ом при старте app)
#    и наполнить БД демо-данными
docker compose exec app node dist/prisma/seed.js

# 4. Проверить
curl http://localhost:3000/health
```

- API: <http://localhost:3000>
- Swagger UI: <http://localhost:3000/docs>
- OpenAPI JSON: <http://localhost:3000/docs/json>
- Health check: <http://localhost:3000/health>

Остановить и удалить контейнеры: `docker compose down` (с данными: `docker compose down -v`).

> Внутри compose сервис `app` всегда слушает порт `3000`, а `DATABASE_URL` и `REDIS_URL` переопределяются на имена сервисов `postgres` и `redis`. Порт публикации задаётся переменной `PORT` из `.env` (`${PORT:-3000}:3000`).

> Этот `docker-compose.yml` поднимает **только бэкенд** для разработки API. Для всего проекта (фронтенд + API + PostgreSQL + Redis) используйте `docker compose up -d --build` из корня репозитория. Для Koyeb используется корневой `Dockerfile.koyeb` (см. [KOYEB.md](../KOYEB.md)).

## Локальный запуск

Подойдёт для разработки без сборки образа приложения. Нужны PostgreSQL 15+ и Redis (их можно поднять только из compose: `docker compose up -d postgres redis`, но тогда пробросьте порты `5432`/`6379` или запускайте приложение в сети compose).

```bash
cd server
cp .env.example .env            # при необходимости поправьте DATABASE_URL, REDIS_URL, JWT_SECRET

npm install                     # postinstall выполнит prisma generate
npm run prisma:deploy           # применить миграции
npm run db:seed                 # демо-пользователи, промокоды, 16 товаров
npm run dev                     # tsx watch src/server.ts (http://localhost:3000)
```

Production-сборка без Docker:

```bash
npm run build                   # prisma generate + tsc → dist/
npm start                       # node dist/src/server.js
```

Полезные скрипты:

| Скрипт | Действие |
| --- | --- |
| `npm run dev` | Запуск с hot-reload (`tsx watch`) |
| `npm run build` | Генерация Prisma Client и компиляция `src/` + `prisma/seed.ts` в `dist/` |
| `npm start` | Запуск собранного приложения (`dist/src/server.js`) |
| `npm run typecheck` | Проверка типов без эмиссии |
| `npm test` | Unit-тесты (Vitest) |
| `npm run test:smoke` | E2E-проверка запущенного API (`API_URL`, по умолчанию `http://localhost:3000`) |
| `npm run prisma:generate` | `prisma generate` |
| `npm run prisma:migrate` | `prisma migrate dev` (создание миграций в разработке) |
| `npm run prisma:deploy` | `prisma migrate deploy` (применение миграций) |
| `npm run db:seed` | Идемпотентный seed (`tsx prisma/seed.ts`) |
| `npm run db:reset` | Сброс БД и повторное применение миграций (`prisma migrate reset --force`) |

## Переменные окружения

Шаблон со всеми значениями и комментариями — [`.env.example`](.env.example). Файл `.env` в git не коммитится.

| Переменная | Обязательна | По умолчанию | Описание |
| --- | --- | --- | --- |
| `NODE_ENV` | нет | `development` | `development` \| `test` \| `production` |
| `PORT` | нет | `3000` | Порт API (и публикуемый порт compose) |
| `HOST` | нет | `0.0.0.0` | Интерфейс прослушивания |
| `LOG_LEVEL` | нет | `info` | `fatal`\|`error`\|`warn`\|`info`\|`debug`\|`trace`\|`silent` |
| `CORS_ORIGIN` | нет | `*` | Список Origin через запятую или `*`. Для проекта: `http://localhost:5173,http://127.0.0.1:5173,https://xiqudtt.github.io` |
| `DATABASE_URL` | **да** | — | `postgresql://user:pass@host:5432/db` (PostgreSQL 15+ / Supabase) |
| `POSTGRES_USER` | для compose | `paws` | Пользователь контейнера PostgreSQL |
| `POSTGRES_PASSWORD` | для compose | `paws` | Пароль PostgreSQL |
| `POSTGRES_DB` | для compose | `paws_store` | Имя БД |
| `REDIS_URL` | нет | `redis://localhost:6379` | `redis://...`, `rediss://...` (Upstash) или `redis+unix://...` |
| `CACHE_TTL_SECONDS` | нет | `90` | TTL кэша каталога, целое 60–120 (60–120 с) |
| `JWT_SECRET` | **да** | — | Секрет подписи JWT, минимум 32 символа |
| `JWT_EXPIRES_IN` | нет | `7d` | Срок жизни токена (`30m`, `12h`, `7d`, …) |
| `BCRYPT_ROUNDS` | нет | `10` | Стоимость bcrypt, 4–15 |
| `SUPABASE_URL` | нет | — | URL проекта Supabase; задаётся вместе с `SUPABASE_KEY` |
| `SUPABASE_KEY` | нет | — | Секретный / `service_role` ключ Supabase (только на сервере!) |
| `SUPABASE_STORAGE_BUCKET` | нет | `product-images` | Публичный bucket для изображений товаров |
| `MAX_UPLOAD_MB` | нет | `5` | Максимальный размер загружаемого файла, 1–20 МБ |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | нет | `admin@pawsstore.dev` / `Admin123!` | Учётные данные admin для seed |
| `SEED_CUSTOMER_EMAIL` / `SEED_CUSTOMER_PASSWORD` | нет | `customer@pawsstore.dev` / `Customer123!` | Учётные данные customer для seed |

Если `SUPABASE_URL` и `SUPABASE_KEY` пусты, API работает полностью, кроме `POST /api/upload` (он вернёт `503`). Если задана только одна из переменных — приложение не стартует с понятной ошибкой конфигурации.

## Демо-данные (seed)

Seed идемпотентен: повторный запуск не создаёт дубликатов.

| Сущность | Значение |
| --- | --- |
| Администратор | `admin@pawsstore.dev` / `Admin123!` (роль `admin`) |
| Покупатель | `customer@pawsstore.dev` / `Customer123!` (роль `customer`) |
| Активный промокод | `SAVE10` — скидка 10% (`is_active = true`) |
| Неактивный промокод | `OLD10` — `is_active = false` (для проверки ошибки «Неверный промокод») |
| Товары | 16 демо-товаров, у каждого 3 изображения (Unsplash) и остаток на складе. ID фиксированы: `11111111-1111-4111-8111-000000000001` … `…016` |

## API

Базовый URL локально: `http://localhost:3000`. Все ответы — JSON (`Content-Type: application/json`), кроме `204 No Content`.

### Общие соглашения

- **Аутентификация**: заголовок `Authorization: Bearer <token>`, где `token` получен из `/api/auth/register` или `/api/auth/login`. В JWT лежат `sub` (id пользователя), `email`, `role`; при каждом запросе пользователь перепроверяется в БД (удалённый пользователь или сменённая роль применяются сразу).
- **RBAC**: `401` — нет/невалиден/просрочен токен; `403` — токен валиден, но роли недостаточно (например, `customer` при попытке создать товар).
- **Формат ошибки**:

  ```json
  {
    "statusCode": 400,
    "error": "Bad Request",
    "message": "Ошибка валидации запроса",
    "details": [{ "field": "email", "message": "must match format \"email\"" }]
  }
  ```

  `details` присутствует только у ошибок валидации (Ajv `allErrors: true` — возвращаются все нарушения сразу).
- **Именование полей**: в JSON — `snake_case` (`created_at`, `stock_quantity`, `discount_percentage`) и `camelCase` для вычисляемых полей корзины (`productId`, `lineTotal`). В БД — `snake_case` (Prisma `@map`).
- **Деньги**: цены и итоги — числа в долларах с точностью до 2 знаков. Внутри сервер считает в центах (целые числа), чтобы избежать ошибок округления; в БД `price` хранится как `DECIMAL(10, 2)`.
- **Пустые query-параметры** (`?search=&min_price=`) игнорируются и трактуются как отсутствующие.

### Сводная таблица эндпоинтов

| Метод | Путь | Доступ | Успех | Назначение |
| --- | --- | --- | --- | --- |
| `GET` | `/` | публичный | `302` | Редирект на `/docs` |
| `GET` | `/health` (и `/api/health`) | публичный | `200` / `503` | Проверка БД и Redis (healthcheck Koyeb) |
| `POST` | `/api/auth/register` | публичный | `201` | Регистрация покупателя (`customer`) |
| `POST` | `/api/auth/login` | публичный | `200` | Вход, выдача JWT |
| `GET` | `/api/auth/me` | JWT | `200` | Текущий пользователь |
| `GET` | `/api/products` | публичный | `200` | Каталог: фильтры, поиск, сортировка, пагинация, Redis-кэш |
| `GET` | `/api/products/:id` | публичный | `200` | Карточка товара (кэшируется) |
| `POST` | `/api/products` | `admin` | `201` | Создать товар, инвалидировать кэш `products:*` |
| `PATCH` | `/api/products/:id` | `admin` | `200` | Частично обновить товар, инвалидировать кэш |
| `DELETE` | `/api/products/:id` | `admin` | `204` | Удалить товар (каскад корзин), инвалидировать кэш |
| `GET` | `/api/cart` | JWT | `200` | Корзина пользователя с итогами |
| `POST` | `/api/cart/items` | JWT | `201` | Добавить товар (количество суммируется) |
| `PATCH` | `/api/cart/items/:id` | JWT | `200` | Изменить количество позиции |
| `DELETE` | `/api/cart/items/:id` | JWT | `200` | Удалить позицию |
| `POST` | `/api/cart/apply-promo` | JWT | `200` | Применить промокод |
| `DELETE` | `/api/cart/promo` | JWT | `200` | Убрать промокод |
| `POST` | `/api/upload` | `admin` | `201` | Загрузить изображение в Supabase Storage |
| `GET` | `/docs` | публичный | `200` | Swagger UI |

---

### Health

`GET /health` → `200`, если PostgreSQL доступна (`status: "ok"` или `"degraded"`, когда Redis недоступен — кэш в это время не используется), и `503`, если БД недоступна.

```json
{
  "status": "ok",
  "timestamp": "2026-12-20T10:16:19.525Z",
  "uptime_seconds": 42,
  "checks": { "database": "up", "redis": "up" }
}
```

### Аутентификация

**`POST /api/auth/register`** — тело `{ "email": "user@example.com", "password": "Password123!" }` (email валидируется, пароль 8–72 символа). Email приводится к нижнему регистру. Роль всегда `customer`.

```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "user": {
    "id": "a1b2c3d4-...",
    "email": "user@example.com",
    "role": "customer",
    "created_at": "2026-12-20T10:00:00.000Z"
  }
}
```

Ошибки: `400` — невалидные данные, `409` — email уже занят.

**`POST /api/auth/login`** — тело `{ "email": "...", "password": "..." }` → `200` с той же структурой `{ token, user }`. Ошибки: `400`, `401` («Неверный email или пароль»).

**`GET /api/auth/me`** (JWT) → объект `user`. `password_hash` никогда не возвращается.

```bash
curl -s -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"Password123!"}'

curl -s -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@pawsstore.dev","password":"Admin123!"}'
```

### Товары (каталог)

**`GET /api/products`** — query-параметры:

| Параметр | Тип | По умолчанию | Описание |
| --- | --- | --- | --- |
| `page` | integer ≥ 1 | `1` | Номер страницы |
| `limit` | integer 1..100 | `12` | Размер страницы |
| `search` | string ≤ 200 | — | Подстрока в `title` **или** `description`, без учёта регистра (PostgreSQL `ILIKE`) |
| `min_price` | number ≥ 0 | — | Минимальная цена (включительно) |
| `max_price` | number ≥ 0 | — | Максимальная цена (включительно); `min_price > max_price` → `400` |
| `min_rating` | number 0..5 | — | Минимальный рейтинг (включительно) |
| `sort_by` | `price` \| `title` | `title` | Поле сортировки |
| `order` | `asc` \| `desc` | `asc` | Направление (при равенстве — стабильный порядок по `id`) |

Ответ (`200`): `items` — массив товаров, `meta` — пагинация.

```json
{
  "items": [
    {
      "id": "11111111-1111-4111-8111-000000000001",
      "title": "Airline-Approved Pet Travel Carrier",
      "description": "Soft-sided pet carrier approved for airline cabin use...",
      "price": 54.99,
      "rating": 4.7,
      "images": [
        "https://images.unsplash.com/photo-...?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-...?auto=format&fit=crop&w=800&q=80",
        "https://images.unsplash.com/photo-...?auto=format&fit=crop&w=800&q=80"
      ],
      "stock_quantity": 25,
      "created_at": "2026-12-20T10:10:00.000Z"
    }
  ],
  "meta": { "total_items": 16, "total_pages": 2, "current_page": 1, "limit": 12 }
}
```

- `total_items` — общее число товаров, подходящих под фильтры (без учёта пагинации);
- `total_pages = ceil(total_items / limit)` (`0`, если товаров нет);
- заголовок ответа `X-Cache: HIT` (из Redis) или `MISS` (запрос к PostgreSQL + запись в кэш).

```bash
curl -s "http://localhost:3000/api/products?page=1&limit=12&search=bed&min_price=10&max_price=100&min_rating=4&sort_by=price&order=desc"
```

**`GET /api/products/:id`** — карточка товара. `400` — некорректный UUID, `404` — товар не найден. Кэшируется ключом `products:item:<id>`, заголовок `X-Cache`.

### Товары (администрирование, роль `admin`)

**`POST /api/products`** — обязательные поля: `title`, `description`, `price` (0.01..99999999.99), `images` (массив 3..20 HTTP(S)-URL), `stock_quantity` (0..1000000); `rating` — опционально (0..5, по умолчанию `0`). Возвращает `201` с созданным товаром. После создания кэш `products:*` полностью инвалидируется.

**`PATCH /api/products/:id`** — частичное обновление: передаются только изменяемые поля (минимум одно; пустое тело `{}` → `400`). Возвращает `200` с обновлённым товаром. `404` — товар не найден. Инвалидирует кэш `products:*`.

**`DELETE /api/products/:id`** — `204 No Content` без тела. Позиции корзин, содержащие товар, удаляются каскадно (`ON DELETE CASCADE`). Повторное удаление → `404`. Инвалидирует кэш `products:*`.

Ошибки RBAC: без токена → `401`, с токеном `customer` → `403`.

```bash
ADMIN_TOKEN="<токен администратора>"

curl -s -X POST http://localhost:3000/api/products \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Reflective Night-Walk Collar",
    "description": "Adjustable nylon collar with reflective stitching.",
    "price": 14.99,
    "rating": 4.4,
    "images": [
      "https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1552053831-71594a27632d?auto=format&fit=crop&w=800&q=80",
      "https://images.unsplash.com/photo-1587300003388-59208cc962cb?auto=format&fit=crop&w=800&q=80"
    ],
    "stock_quantity": 30
  }'

curl -s -X PATCH http://localhost:3000/api/products/<id> \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"price": 13.49, "stock_quantity": 20}'

curl -s -o /dev/null -w "%{http_code}\n" -X DELETE http://localhost:3000/api/products/<id> \
  -H "Authorization: Bearer $ADMIN_TOKEN"
```

### Корзина (JWT)

Все маршруты требуют JWT и работают только с корзиной текущего пользователя. Чужая позиция корзины неотличима от несуществующей (`404`). Пустая корзина создаётся автоматически при первом обращении.

Структура ответа (её возвращают все операции, кроме `DELETE /api/products/:id`):

```json
{
  "id": "c0ffee00-0000-4000-8000-000000000001",
  "items": [
    {
      "id": "d1e2f3a4-...",
      "productId": "11111111-1111-4111-8111-000000000001",
      "quantity": 2,
      "product": { "id": "11111111-1111-4111-8111-000000000001", "title": "…", "price": 54.99, "…": "…" },
      "lineTotal": 109.98
    }
  ],
  "promo": { "code": "SAVE10", "discount_percentage": 10 },
  "summary": {
    "items_count": 2,
    "subtotal": 109.98,
    "discount": 11.0,
    "total": 98.98
  }
}
```

- `items_count` — суммарное количество единиц товара;
- `subtotal = Σ price × quantity`; `discount = round(subtotal × discount_percentage / 100)`; `total = subtotal − discount` (расчёт в центах);
- `promo` — `{ code, discount_percentage }` или `null`. Скидка пересчитывается при каждом изменении корзины, только если промокод всё ещё активен (`is_active = true`).

| Метод и путь | Тело | Описание |
| --- | --- | --- |
| `GET /api/cart` | — | Текущая корзина |
| `POST /api/cart/items` | `{ "productId": "<uuid>", "quantity": 2 }` (`quantity` 1..999, по умолчанию `1`) | Добавляет товар; если он уже в корзине — количество суммируется. `404` — товара нет, `409` — превышен `stock_quantity` |
| `PATCH /api/cart/items/:id` | `{ "quantity": 3 }` (1..999) | Изменяет количество. `404` — позиции нет/чужая, `409` — превышен остаток |
| `DELETE /api/cart/items/:id` | — | Удаляет позицию, возвращает обновлённую корзину (`200`) |
| `POST /api/cart/apply-promo` | `{ "code": "save10" }` | Ищет промокод без учёта регистра и пробелов по краям, требует `is_active = true`. Успех `200`; иначе `400` с `message` **ровно** `"Неверный промокод"` (неизвестный, неактивный или пустой код) |
| `DELETE /api/cart/promo` | — | Снимает промокод (`promo: null`, `discount: 0`) |

```bash
TOKEN="<токен покупателя>"

curl -s http://localhost:3000/api/cart -H "Authorization: Bearer $TOKEN"

curl -s -X POST http://localhost:3000/api/cart/items \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"productId":"11111111-1111-4111-8111-000000000001","quantity":2}'

curl -s -X PATCH http://localhost:3000/api/cart/items/<cartItemId> \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"quantity":3}'

curl -s -X POST http://localhost:3000/api/cart/apply-promo \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"code":"SAVE10"}'

curl -s -X POST http://localhost:3000/api/cart/apply-promo \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"code":"NOPE"}'
# {"statusCode":400,"error":"Bad Request","message":"Неверный промокод"}
```

### Загрузка изображений (опционально, роль `admin`)

**`POST /api/upload`** — `multipart/form-data`, единственное поле `file` (JPEG, PNG, WebP, GIF; до `MAX_UPLOAD_MB` МБ). Файл загружается в публичный bucket `SUPABASE_STORAGE_BUCKET`, ответ `201`:

```json
{
  "url": "https://<project>.supabase.co/storage/v1/object/public/product-images/2026/12/<uuid>.jpg",
  "path": "2026/12/<uuid>.jpg",
  "bucket": "product-images",
  "content_type": "image/jpeg",
  "size": 184320
}
```

`url` можно сразу добавлять в массив `images` товара. Ошибки: `401`/`403` (не admin), `400` (не тот формат/поле/пустой файл), `413` (слишком большой), `502` (ошибка Supabase Storage), `503` (не заданы `SUPABASE_URL`/`SUPABASE_KEY`).

```bash
curl -s -X POST http://localhost:3000/api/upload \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -F "file=@./pet.jpg"
```

Готовые примеры всех запросов (включая негативные сценарии) — в файле [`api.http`](api.http).

## Кэширование каталога

- **Ключ списка** строится из нормализованного запроса (значения по умолчанию применены, порядок параметров не важен):

  ```text
  products:page=1&limit=12&sort_by=title&order=asc[&search=...][&min_price=...][&max_price=...][&min_rating=...]
  ```

- **Ключ карточки**: `products:item:<id>`.
- **TTL**: `CACHE_TTL_SECONDS` (по умолчанию 90 с; допустимо только 60–120).
- **Инвалидация**: `POST /api/products`, `PATCH /api/products/:id` и `DELETE /api/products/:id` после успешной записи в БД выполняют `SCAN` по `products:*` и удаляют найденные ключи (чанками, без блокирующего `KEYS`). Кэш корзины не используется — корзина всегда читается из БД.
- **Деградация**: если Redis недоступен, запросы каталога выполняются напрямую к PostgreSQL и возвращают `X-Cache: MISS`; ошибки Redis логируются, но не ломают API. `GET /health` в этом случае отвечает `200` со `status: "degraded"`.
- Заголовок `X-Cache` доступен фронтенду по CORS (`exposedHeaders`).

## База данных

Модели Prisma (`prisma/schema.prisma`):

- **User** (`users`): `id uuid`, `email` (unique, хранится в нижнем регистре), `password_hash`, `role` (`user_role`: `customer` | `admin`), `created_at`.
- **Product** (`products`): `id uuid`, `title`, `description text`, `price decimal(10,2)`, `rating float`, `images text[]`, `stock_quantity`, `created_at`, `updated_at`.
- **Cart** (`carts`): `id uuid`, `user_id` (unique → одна корзина на пользователя, `ON DELETE CASCADE`), `promo_code_id` (nullable, `ON DELETE SET NULL`), `created_at`, `updated_at`.
- **CartItem** (`cart_items`): `id uuid`, `cart_id` (`ON DELETE CASCADE`), `product_id` (`ON DELETE CASCADE`), `quantity`, `created_at`, `updated_at`; уникальная пара `(cart_id, product_id)`.
- **PromoCode** (`promo_codes`): `id uuid`, `code` (unique), `discount_percentage`, `is_active`, `created_at`, `updated_at`.

CHECK-ограничения миграции `20261220120000_init` дублируют бизнес-правила на уровне БД:
`price >= 0`, `rating BETWEEN 0 AND 5`, `stock_quantity >= 0`, `cardinality(images) >= 3`, `quantity > 0`, `discount_percentage BETWEEN 1 AND 100`.

Миграции применяются командой `npm run prisma:deploy` (локально) или автоматически entrypoint'ом контейнера при старте. Для облачной Supabase используйте строку подключения Session pooler / direct с `?sslmode=require` (см. [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)).

## Тесты и проверки

```bash
cd server

npm run typecheck     # tsc --noEmit
npm test              # 30 unit-тестов (Vitest): деньги, ключи кэша, сериализация, env
npm run build         # сборка dist/

# E2E-проверка против запущенного API (нужны применённые миграции и seed):
API_URL=http://localhost:3000 npm run test:smoke
```

Скрипт `scripts/smoke-test.ts` проверяет health, регистрацию/логин/`me`, каталог (фильтры, поиск, сортировку, пагинацию), `X-Cache` и инвалидацию кэша, RBAC, CRUD товаров, корзину, промокоды, каскадное удаление позиций корзины, `POST /api/upload`, CORS и Swagger. Временные тестовые данные удаляются после выполнения.

## Swagger

- UI: <http://localhost:3000/docs>
- Спецификация OpenAPI 3.0.3: <http://localhost:3000/docs/json> (или `/docs/yaml`)
- В UI можно нажать **Authorize** и вставить JWT (кнопка `Authorize` использует схему `bearerAuth`), чтобы выполнять защищённые запросы прямо из браузера.

## Деплой

Пошаговая инструкция — в [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md):

- **PostgreSQL** — Supabase (Postgres 15+);
- **Redis** — Upstash Redis (`rediss://...`);
- **API** — Koyeb (сборка из `server/Dockerfile`, рабочая директория `server`, health check `GET /health`, порт `3000`);
- **Изображения** — Supabase Storage, публичный bucket `product-images`;
- **Фронтенд** — GitHub Pages: <https://xiqudtt.github.io/PawsStore/> (Origin добавлен в `CORS_ORIGIN`).

## Git Flow

Пошаговый план ветвления и коммитов (Conventional Commits, `main` / `dev` / `feature/*`) — в [docs/GIT_FLOW.md](docs/GIT_FLOW.md).
