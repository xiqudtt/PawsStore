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

## Деплой на Render (Docker)

Для Render подготовлен корневой `Dockerfile`: он собирает фронтенд и бэкенд в один образ, nginx отдаёт SPA и проксирует `/api`, `/health`, `/docs` на Fastify. PostgreSQL и Redis подключаются через переменные окружения.

Кратко:

1. Создайте managed PostgreSQL и Redis (Supabase/Upstash или Render), скопируйте connection strings.
2. В Render: **New + → Web Service → GitHub** → выберите репозиторий `xiqudtt/PawsStore`.
3. Настройки: Environment = **Docker**, Dockerfile Path = `./Dockerfile`, Branch = `main`.
4. Переменные окружения: `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` (длинная случайная строка), `SEED_ON_START=true`. `PORT` не задавайте (Render задаёт сам).
5. После деплоя проверьте `/health`, `/api/products`, `/docs` и главную страницу.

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
- [server/api.http](server/api.http)
