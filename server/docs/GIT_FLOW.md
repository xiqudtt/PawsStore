# Git Flow: пошаговый план ветвления и коммитов

Документ описывает, как разложить готовый бэкенд `server/` по веткам и осмысленным коммитам в стиле **Git Flow** с сообщениями в формате **Conventional Commits**. Коммиты по этому плану **ещё не сделаны** — рабочее дерево содержит незакоммиченный `server/` и незавершённый рефакторинг фронтенда (`src/client/`).

## 1. Модель ветвления в этом репозитории

| Ветка | Роль | Примечание |
| --- | --- | --- |
| `main` | Продакшен. В `main` попадает только проверенный код | Koyeb собирает образ из `main` (`server/Dockerfile`) |
| `dev` | Ветка интеграции (аналог `develop` в Git Flow) | Локальная `dev` синхронизирована с `origin/dev`; фичи вливаются сюда |
| `feature/auth` | Регистрация, вход, JWT, RBAC | Создаётся от `dev` |
| `feature/products-cache` | Каталог, фильтры/поиск/сортировка, CRUD админа, Redis-кэш и инвалидация | Создаётся от `dev` после вливания `feature/auth` |
| `feature/cart` | Корзина и промокоды | Создаётся от `dev` после вливания `feature/products-cache` |
| `feature/upload-docker` | Supabase Storage, Docker, документация, smoke-тест | Создаётся от `dev` после вливания `feature/cart` |
| `release/1.0.0` | Подготовка релиза | Вливается в `main` (с тегом `v1.0.0`) и обратно в `dev` |
| `hotfix/*` | Срочные исправления продакшена | От `main`, затем merge в `main` (тег) и в `dev` |

> В `origin` уже есть старые ветки `feature/cart`, `feature/home`, `feature/prod` — все они полностью влиты в `dev` (`git branch -r --merged dev`). Ветку `feature/cart` можно безопасно пересоздать от актуального `dev` (или назвать новую `feature/backend-cart`, если не хотите трогать старую). Ветка `gh-pages` — служебная для публикации фронтенда, бэкенд её не затрагивает.

## 2. Подготовка: не смешивать с WIP фронтенда

Сейчас в рабочем дереве:

- 59 удалённых файлов старого фронтенда (`src/*`) и неотслеживаемая папка `src/client/` — **ваша незавершённая перестройка фронтенда**;
- неотслеживаемая папка `server/` — готовый бэкенд.

Перед работой с ветками сохраните фронтенд-изменения отдельно, чтобы они не попали в коммиты бэкенда:

```bash
cd D:/PawsStore/PawsStore

# Вариант A: спрятать WIP (включая неотслеживаемые файлы)
git stash push -u -m "wip: frontend src/client restructure"

# Вариант B (предпочтительно): закоммитить фронтенд в его собственную ветку
git switch -c feature/frontend-structure
git add -A src
git commit -m "refactor(frontend): move sources to src/client"
git switch dev
```

Проверьте, что в `server/.gitignore` игнорируются `node_modules/`, `dist/`, `.env`, `src/generated/` (это уже настроено) и что `git status` не показывает `server/.env`, `server/node_modules` или `server/dist`.

В каждом коммите ниже указывайте файлы явно (`git add server/...`), а не `git add -A`, чтобы не захватить лишнее.

## 3. Соглашение о коммитах (Conventional Commits)

Формат: `<type>(<scope>): <краткое описание в императиве>`.

| Type | Когда использовать | Пример |
| --- | --- | --- |
| `feat` | Новая функциональность API | `feat(auth): add JWT login and registration` |
| `fix` | Исправление поведения | `fix(cart): return exact invalid promo message` |
| `chore` | Каркас, конфигурация, зависимости | `chore(server): scaffold Fastify TypeScript project` |
| `build` | Docker, сборка, инфраструктура | `build(docker): add multi-stage Dockerfile and compose` |
| `test` | Тесты | `test(e2e): add API smoke test` |
| `docs` | Документация и примеры запросов | `docs(api): add README, Swagger and request examples` |
| `merge` / `release` | Служебные коммиты слияния и релиза | `merge: feature/auth into dev`, `release: v1.0.0` |

Scope для бэкенда: `server`, `auth`, `products`, `cache`, `cart`, `promo`, `upload`, `docker`, `api`, `e2e`.

## 4. Пошаговый план по ветками и коммитам

Все команды выполняются из корня репозитория `D:/PawsStore/PawsStore`.

### Шаг 0. Актуализировать `dev`

```bash
git switch dev
git pull --ff-only origin dev
```

### Шаг 1. Ветка `feature/auth`

```bash
git switch -c feature/auth dev
```

**Коммит 1 — каркас проекта, схема БД, инфраструктурные плагины:**

```bash
git add server/package.json server/package-lock.json \
        server/tsconfig.json server/tsconfig.build.json \
        server/prisma.config.ts server/vitest.config.ts \
        server/.gitignore server/.gitattributes server/.dockerignore \
        server/prisma/schema.prisma server/prisma/migrations \
        server/prisma/seed.ts \
        server/src/config/env.ts server/src/server.ts server/src/app.ts \
        server/src/plugins/prisma.ts server/src/plugins/redis.ts \
        server/src/routes/health.ts server/src/schemas/common.ts \
        server/src/utils/errors.ts server/src/utils/async.ts server/src/utils/prisma-errors.ts \
        server/tests/env.test.ts
git commit -m "chore(server): scaffold Fastify TypeScript backend with Prisma and Redis"
```

> В этом коммите `app.ts` можно добавить в минимальном виде (health + плагины + обработчики ошибок); подключение auth-плагина и роутов добавляется следующим коммитом. Схема Prisma и миграция уже содержат все таблицы (User, Product, Cart, CartItem, PromoCode), а seed — демо-данные.

**Коммит 2 — аутентификация, JWT и RBAC:**

```bash
git add server/src/routes/auth.ts server/src/schemas/auth.ts \
        server/src/services/auth.service.ts \
        server/src/plugins/auth.ts \
        server/src/middleware/authenticate.ts server/src/middleware/require-role.ts \
        server/src/utils/password.ts server/src/utils/jwt.ts server/src/utils/serialize.ts \
        server/src/types/auth.ts server/src/types/fastify.d.ts \
        server/tests/serialize.test.ts \
        server/src/app.ts
git commit -m "feat(auth): add registration, login, JWT authentication and RBAC"
```

Проверка перед push:

```bash
cd server && npm ci && npm run typecheck && npm test && npm run build && cd ..
git push -u origin feature/auth
```

Вливание в `dev`:

```bash
git switch dev
git merge --no-ff feature/auth -m "merge: feature/auth into dev"
git push origin dev
```

### Шаг 2. Ветка `feature/products-cache`

```bash
git switch -c feature/products-cache dev
```

**Коммит 3 — публичный каталог (фильтры, поиск, сортировка, пагинация) и кэш Redis:**

```bash
git add server/src/routes/products.ts server/src/schemas/product.ts \
        server/src/services/product.service.ts server/src/services/catalog-cache.service.ts \
        server/src/utils/cache-key.ts server/src/utils/money.ts server/src/utils/serialize.ts \
        server/tests/cache-key.test.ts server/tests/money.test.ts \
        server/src/app.ts
git commit -m "feat(products): add catalog API with filters, search, sorting and pagination"
```

**Коммит 4 — администрирование товаров и инвалидация кэша `products:*`:**

```bash
git add server/src/routes/products.ts server/src/services/product.service.ts \
        server/src/services/catalog-cache.service.ts server/src/schemas/product.ts
git commit -m "feat(products): add admin CRUD and Redis cache invalidation"
```

> Если при добавлении файлов целиком (без `git add -p`) разделить публичную и админскую части неудобно, объедините коммиты 3–4 в один: `feat(products): add cached catalog, admin CRUD and cache invalidation`. Логика и проверяемость от этого не пострадают.

Проверка и вливание:

```bash
cd server && npm run typecheck && npm test && npm run build && cd ..
git push -u origin feature/products-cache

git switch dev
git merge --no-ff feature/products-cache -m "merge: feature/products-cache into dev"
git push origin dev
```

### Шаг 3. Ветка `feature/cart`

Если старая `feature/cart` ещё существует в `origin` и не нужна, удалите её (она уже влита в `dev`):

```bash
git push origin --delete feature/cart   # опционально; ветка полностью влита в dev
git switch -c feature/cart dev
```

**Коммит 5 — корзина с проверкой остатков:**

```bash
git add server/src/routes/cart.ts server/src/schemas/cart.ts \
        server/src/services/cart.service.ts server/src/app.ts
git commit -m "feat(cart): add server-side cart with stock validation"
```

**Коммит 6 — промокоды и скидка:**

```bash
git add server/src/services/cart.service.ts server/src/routes/cart.ts server/src/schemas/cart.ts
git commit -m "feat(promo): add promo code validation and discount calculation"
```

> Допустимо объединить коммиты 5–6 в один `feat(cart): add cart CRUD, stock checks and promo codes`, если файлы коммитятся целиком.

Проверка и вливание:

```bash
cd server && npm run typecheck && npm test && npm run build && cd ..
git push -u origin feature/cart

git switch dev
git merge --no-ff feature/cart -m "merge: feature/cart into dev"
git push origin dev
```

### Шаг 4. Ветка `feature/upload-docker`

```bash
git switch -c feature/upload-docker dev
```

**Коммит 7 — загрузка изображений в Supabase Storage (admin):**

```bash
git add server/src/routes/upload.ts server/src/schemas/upload.ts \
        server/src/services/storage.service.ts \
        server/src/config/env.ts server/src/app.ts
git commit -m "feat(upload): add admin image upload to Supabase Storage"
```

**Коммит 8 — Docker и Compose:**

```bash
git add server/Dockerfile server/docker-entrypoint.sh server/docker-compose.yml \
        server/.dockerignore server/.env.example server/.gitattributes
git commit -m "build(docker): add multi-stage Dockerfile and compose with PostgreSQL and Redis"
```

**Коммит 9 — E2E smoke-тест:**

```bash
git add server/scripts/smoke-test.ts server/package.json server/package-lock.json
git commit -m "test(e2e): add API smoke test for auth, cache, cart and promo flows"
```

**Коммит 10 — документация и примеры запросов:**

```bash
git add server/README.md server/docs/DEPLOYMENT.md server/docs/GIT_FLOW.md \
        server/api.http README.md
git commit -m "docs(api): add README, deployment guide, Git Flow plan and request examples"
```

Проверка и вливание:

```bash
cd server && npm ci && npm run typecheck && npm test && npm run build && cd ..
git push -u origin feature/upload-docker

git switch dev
git merge --no-ff feature/upload-docker -m "merge: feature/upload-docker into dev"
git push origin dev
```

### Шаг 5. Релиз `1.0.0`: `dev` → `main`

```bash
git switch -c release/1.0.0 dev

# Финальная проверка на релизной ветке
cd server
npm ci
npm run typecheck
npm test
npm run build
# E2E (нужны запущенные PostgreSQL/Redis; при необходимости поднимите их и примените миграции/seed):
# docker compose up -d --build && docker compose exec app node dist/prisma/seed.js
# $env:API_URL="http://localhost:3000"; npm run test:smoke
cd ..

git push -u origin release/1.0.0

# Влить релиз в main и поставить тег
git switch main
git pull --ff-only origin main
git merge --no-ff release/1.0.0 -m "release: PawsStore API v1.0.0"
git tag -a v1.0.0 -m "PawsStore API v1.0.0"

# Синхронизировать main обратно в dev
git switch dev
git merge --no-ff main -m "chore: sync main back into dev"

# Отправить всё в origin (ветки и тег)
git push origin dev main v1.0.0
```

После пуша в `main` Koyeb автоматически пересоберёт образ из `server/Dockerfile` и применит миграции при старте (см. [DEPLOYMENT.md](DEPLOYMENT.md)).

### Шаг 6. Удаление слитых веток (опционально)

```bash
git branch -d feature/auth feature/products-cache feature/cart feature/upload-docker release/1.0.0
git push origin --delete feature/auth feature/products-cache feature/cart feature/upload-docker release/1.0.0
```

## 5. Hotfix-процесс (если что-то сломалось в проде)

```bash
git switch -c hotfix/cart-promo-message main
# ... исправление и тест ...
git add server/src/services/cart.service.ts server/scripts/smoke-test.ts
git commit -m "fix(cart): return 'Неверный промокод' for inactive promo codes"

git switch main
git merge --no-ff hotfix/cart-promo-message -m "merge: hotfix/cart-promo-message into main"
git tag -a v1.0.1 -m "PawsStore API v1.0.1"

git switch dev
git merge --no-ff main -m "chore: sync hotfix v1.0.1 into dev"

git push origin main dev v1.0.1
git push origin --delete hotfix/cart-promo-message
```

## 6. Сводная таблица коммитов

| # | Ветка | Сообщение коммита | Основные файлы |
| --- | --- | --- | --- |
| 1 | `feature/auth` | `chore(server): scaffold Fastify TypeScript backend with Prisma and Redis` | конфиги, `prisma/**`, `seed.ts`, `env.ts`, `server.ts`, `app.ts`, плагины `prisma`/`redis`, `health.ts`, базовые утилиты |
| 2 | `feature/auth` | `feat(auth): add registration, login, JWT authentication and RBAC` | `routes/auth.ts`, `schemas/auth.ts`, `services/auth.service.ts`, `plugins/auth.ts`, `middleware/*`, `utils/jwt.ts`, `utils/password.ts`, `utils/serialize.ts`, `types/*` |
| 3 | `feature/products-cache` | `feat(products): add catalog API with filters, search, sorting and pagination` | `routes/products.ts` (GET), `schemas/product.ts`, `services/product.service.ts`, `services/catalog-cache.service.ts`, `utils/cache-key.ts`, `utils/money.ts` |
| 4 | `feature/products-cache` | `feat(products): add admin CRUD and Redis cache invalidation` | admin-маршруты `products`, инвалидация `products:*` |
| 5 | `feature/cart` | `feat(cart): add server-side cart with stock validation` | `routes/cart.ts`, `schemas/cart.ts`, `services/cart.service.ts` |
| 6 | `feature/cart` | `feat(promo): add promo code validation and discount calculation` | логика промокодов в `cart.service.ts` и схеме корзины |
| 7 | `feature/upload-docker` | `feat(upload): add admin image upload to Supabase Storage` | `routes/upload.ts`, `schemas/upload.ts`, `services/storage.service.ts` |
| 8 | `feature/upload-docker` | `build(docker): add multi-stage Dockerfile and compose with PostgreSQL and Redis` | `Dockerfile`, `docker-entrypoint.sh`, `docker-compose.yml`, `.dockerignore`, `.env.example` |
| 9 | `feature/upload-docker` | `test(e2e): add API smoke test for auth, cache, cart and promo flows` | `scripts/smoke-test.ts`, `package.json` |
| 10 | `feature/upload-docker` | `docs(api): add README, deployment guide, Git Flow plan and request examples` | `README.md` (корень), `server/README.md`, `server/docs/*`, `server/api.http` |
| 11 | `release/1.0.0` → `main` | `release: PawsStore API v1.0.0` + тег `v1.0.0` | merge-коммит |

## 7. Что не должно попасть в git

- `server/.env` (реальные секреты) — в репозитории только `server/.env.example`;
- `server/node_modules/`, `server/dist/`, `server/src/generated/` (генерируется `prisma generate` на `postinstall` и при сборке);
- ваш незавершённый рефакторинг `src/client/` и удаления старого `src/*` — отдельной веткой/коммитом фронтенда.

Проверить перед первым коммитом:

```bash
git status --short server | Select-String -Pattern '\.env$|node_modules|dist/'   # PowerShell: ничего не должно найтись
# или в bash:
git status --short server | grep -E '\\.env$|node_modules|dist/' || echo "OK"
```
