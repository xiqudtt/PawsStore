import { errorRef } from './common.js';

export const userSchema = {
  $id: 'User',
  type: 'object',
  description: 'Публичные данные пользователя (без password_hash)',
  properties: {
    id: { type: 'string', format: 'uuid' },
    email: { type: 'string', format: 'email' },
    role: { type: 'string', enum: ['customer', 'admin'] },
    created_at: { type: 'string', format: 'date-time' },
  },
  required: ['id', 'email', 'role', 'created_at'],
} as const;

export const authResponseSchema = {
  $id: 'AuthResponse',
  type: 'object',
  description: 'JWT и данные пользователя',
  properties: {
    token: {
      type: 'string',
      description: 'JWT. Передавайте в заголовке: Authorization: Bearer <token>',
    },
    user: { $ref: 'User#' },
  },
  required: ['token', 'user'],
} as const;

export const registerBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['email', 'password'],
  properties: {
    email: { type: 'string', format: 'email', maxLength: 254, example: 'customer@example.com' },
    password: {
      type: 'string',
      minLength: 8,
      maxLength: 72,
      description: 'Минимум 8 символов (не более 72 байт — ограничение bcrypt)',
      example: 'Customer123!',
    },
  },
} as const;

export const loginBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['email', 'password'],
  properties: {
    email: { type: 'string', format: 'email', maxLength: 254, example: 'admin@pawsstore.dev' },
    password: { type: 'string', minLength: 1, maxLength: 72, example: 'Admin123!' },
  },
} as const;

export const registerRouteSchema = {
  tags: ['Auth'],
  summary: 'Регистрация покупателя',
  description:
    'Создаёт пользователя с ролью customer (роль admin через API не выдаётся), хеширует пароль (bcrypt) ' +
    'и возвращает JWT. Email приводится к нижнему регистру.',
  body: registerBodySchema,
  response: {
    201: authResponseSchema,
    400: errorRef,
    409: errorRef,
  },
} as const;

export const loginRouteSchema = {
  tags: ['Auth'],
  summary: 'Вход в аккаунт',
  description: 'Проверяет email и пароль и возвращает JWT (срок действия — JWT_EXPIRES_IN).',
  body: loginBodySchema,
  response: {
    200: authResponseSchema,
    400: errorRef,
    401: errorRef,
  },
} as const;

export const meRouteSchema = {
  tags: ['Auth'],
  summary: 'Текущий пользователь',
  description: 'Возвращает данные владельца переданного JWT.',
  security: [{ bearerAuth: [] }],
  response: {
    200: userSchema,
    401: errorRef,
  },
} as const;
