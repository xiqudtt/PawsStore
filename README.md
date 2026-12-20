# PawsStore

Полноценный учебный full-stack проект интернет-магазина товаров для животных.

## Что внутри

- `src/client/` — фронтенд (React + Vite), подключён к backend API.
- `server/` — backend (Fastify + TypeScript + PostgreSQL + Prisma + Redis + JWT + Swagger).
- `docker-compose.yml` (в корне) — общий запуск всего проекта: frontend + backend + PostgreSQL + Redis.

## Быстрый запуск (всё вместе, Docker)

Требования: Docker Desktop / Docker Engine + Docker Compose.

```bash
# из корня репозитория
docker compose up -d --build

# заполнить БД демо-данными (один раз после первого запуска)
docker compose exec backend node dist/prisma/seed.js
```

После запуска:
- Frontend (магазин): http://localhost
- Backend API: http://localhost/api (проксируется через frontend nginx)
- Healthcheck: http://localhost/health
- Swagger UI: http://localhost/docs

По умолчанию frontend открывается на порту `80` (можно изменить через `FRONTEND_PORT` в `.env`).

## Деплой на Koyeb (Docker)

Для Koyeb подготовлен отдельный `Dockerfile.koyeb`: он собирает фронтенд и бэкенд в один образ, а PostgreSQL/Redis подключает через переменные окружения.

Подробная инструкция: [KOYEB.md](KOYEB.md).

Кратко:

1. Создайте managed PostgreSQL и Redis, скопируйте connection strings.
2. В Koyeb выберите **GitHub → Dockerfile**, укажите `Dockerfile.koyeb`, порт `80`.
3. Задайте `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET`, `CORS_ORIGIN={{ KOYEB_PUBLIC_DOMAIN }}`, `SEED_ON_START=true`.
4. Проверьте `/health`, `/api/products`, `/docs`.

## Демо-аккаунты

- Администратор: `admin@pawsstore.dev` / `Admin123!`
- Покупатель: `customer@pawsstore.dev` / `Customer123!`
- Промокод: `SAVE10` (10%)

## Что связано

- Каталог товаров загружается из API (`/api/products`).
- Страница товара загружается из API (`/api/products/:id`).
- Вход/регистрация работают через API (`/api/auth/login`, `/api/auth/register`, `/api/auth/me`).
- Корзина гостя хранится локально; после входа синхронизируется с серверной корзиной (`/api/cart`).
- Промокод применяется через API (`/api/cart/apply-promo`).

## Локальная разработка (без Docker)

### 1) Backend

```bash
cd server
npm install
cp .env.example .env
# запустить PostgreSQL и Redis (можно через server/docker-compose.yml)
docker compose up -d postgres redis
npm run prisma:deploy
npm run db:seed
npm run dev
```

Backend: `http://localhost:3000`.

### 2) Frontend

```bash
# из корня репозитория
npm install
npm run dev
```

Frontend: `http://localhost:5173` (Vite proxy проксирует `/api`, `/docs`, `/health` на backend).

## Переменные окружения

- Корневой `.env.example` — для общего docker-compose.
- `server/.env.example` — для отдельного запуска backend.

## Полезные команды

```bash
# остановить общий стек
docker compose down

# остановить и удалить данные БД/Redis
docker compose down -v

# логи
docker compose logs -f backend
docker compose logs -f frontend
```

## Документация backend

- [server/README.md](server/README.md)
- [server/docs/DEPLOYMENT.md](server/docs/DEPLOYMENT.md)
- [server/docs/GIT_FLOW.md](server/docs/GIT_FLOW.md)
- [server/api.http](server/api.http)
