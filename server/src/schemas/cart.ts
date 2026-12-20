import { errorRef } from './common.js';

export const cartItemSchema = {
  $id: 'CartItem',
  type: 'object',
  properties: {
    id: { type: 'string', format: 'uuid', description: 'ID позиции корзины (используется в PATCH/DELETE)' },
    productId: { type: 'string', format: 'uuid' },
    quantity: { type: 'integer', example: 2 },
    product: { $ref: 'Product#' },
    lineTotal: { type: 'number', example: 109.98, description: 'price × quantity' },
  },
  required: ['id', 'productId', 'quantity', 'product', 'lineTotal'],
} as const;

export const cartSchema = {
  $id: 'Cart',
  type: 'object',
  description: 'Корзина пользователя с пересчитанными итогами',
  properties: {
    id: { type: 'string', format: 'uuid' },
    items: { type: 'array', items: { $ref: 'CartItem#' } },
    promo: {
      type: 'object',
      nullable: true,
      description: 'Применённый активный промокод или null',
      properties: {
        code: { type: 'string', example: 'SAVE10' },
        discount_percentage: { type: 'integer', example: 10 },
      },
      required: ['code', 'discount_percentage'],
    },
    summary: {
      type: 'object',
      properties: {
        items_count: { type: 'integer', example: 3, description: 'Суммарное количество единиц товара' },
        subtotal: { type: 'number', example: 164.97 },
        discount: { type: 'number', example: 16.5 },
        total: { type: 'number', example: 148.47, description: 'subtotal − discount (без учёта налогов)' },
      },
      required: ['items_count', 'subtotal', 'discount', 'total'],
    },
  },
  required: ['id', 'items', 'promo', 'summary'],
} as const;

export const addCartItemBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['productId'],
  properties: {
    productId: { type: 'string', format: 'uuid', description: 'ID добавляемого товара' },
    quantity: {
      type: 'integer',
      minimum: 1,
      maximum: 999,
      default: 1,
      description: 'Количество (по умолчанию 1). Если товар уже в корзине — количество суммируется',
    },
  },
} as const;

export const updateCartItemBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['quantity'],
  properties: {
    quantity: {
      type: 'integer',
      minimum: 1,
      maximum: 999,
      description: 'Новое количество (для удаления используйте DELETE)',
    },
  },
} as const;

export const applyPromoBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['code'],
  properties: {
    code: {
      type: 'string',
      maxLength: 64,
      description: 'Промокод (регистр не важен), например SAVE10',
      example: 'SAVE10',
    },
  },
} as const;

export const cartItemParamsSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['id'],
  properties: {
    id: { type: 'string', format: 'uuid', description: 'ID позиции корзины (CartItem.id)' },
  },
} as const;

export const getCartRouteSchema = {
  tags: ['Cart'],
  summary: 'Корзина текущего пользователя',
  description:
    'Возвращает корзину с товарами и итогами. Пустая корзина создаётся автоматически при первом обращении.',
  security: [{ bearerAuth: [] }],
  response: {
    200: cartSchema,
    401: errorRef,
  },
} as const;

export const addCartItemRouteSchema = {
  tags: ['Cart'],
  summary: 'Добавить товар в корзину',
  description:
    'Если товар уже есть в корзине, количество суммируется. Проверяется наличие на складе (stock_quantity). ' +
    'Возвращает обновлённую корзину целиком.',
  security: [{ bearerAuth: [] }],
  body: addCartItemBodySchema,
  response: {
    201: cartSchema,
    400: errorRef,
    401: errorRef,
    404: errorRef,
    409: errorRef,
  },
} as const;

export const updateCartItemRouteSchema = {
  tags: ['Cart'],
  summary: 'Изменить количество позиции корзины',
  description:
    'Меняет quantity у позиции корзины текущего пользователя (проверяется stock_quantity). ' +
    'Возвращает обновлённую корзину целиком.',
  security: [{ bearerAuth: [] }],
  params: cartItemParamsSchema,
  body: updateCartItemBodySchema,
  response: {
    200: cartSchema,
    400: errorRef,
    401: errorRef,
    404: errorRef,
    409: errorRef,
  },
} as const;

export const removeCartItemRouteSchema = {
  tags: ['Cart'],
  summary: 'Удалить позицию из корзины',
  description: 'Удаляет позицию корзины текущего пользователя и возвращает обновлённую корзину.',
  security: [{ bearerAuth: [] }],
  params: cartItemParamsSchema,
  response: {
    200: cartSchema,
    400: errorRef,
    401: errorRef,
    404: errorRef,
  },
} as const;

export const applyPromoRouteSchema = {
  tags: ['Cart'],
  summary: 'Применить промокод',
  description:
    'Проверяет промокод в БД (PromoCode.code + is_active = true), прикрепляет его к корзине и ' +
    'пересчитывает итоги: discount = subtotal × discount_percentage / 100, total = subtotal − discount. ' +
    'При неверном или неактивном коде возвращает 400 с сообщением «Неверный промокод».',
  security: [{ bearerAuth: [] }],
  body: applyPromoBodySchema,
  response: {
    200: cartSchema,
    400: errorRef,
    401: errorRef,
  },
} as const;

export const removePromoRouteSchema = {
  tags: ['Cart'],
  summary: 'Убрать промокод',
  description: 'Открепляет промокод от корзины и возвращает пересчитанные итоги (discount = 0).',
  security: [{ bearerAuth: [] }],
  response: {
    200: cartSchema,
    401: errorRef,
  },
} as const;
