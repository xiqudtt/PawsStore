import { errorRef } from './common.js';

const productBody = {
  type: 'object',
  description: 'Товар каталога',
  properties: {
    id: { type: 'string', format: 'uuid' },
    title: { type: 'string', example: 'Airline-Approved Pet Travel Carrier' },
    description: {
      type: 'string',
      description: 'Текст для аккордеона описания на странице товара',
      example: 'Soft-sided pet carrier approved for airline cabin use...',
    },
    price: { type: 'number', example: 54.99 },
    rating: { type: 'number', example: 4.5 },
    images: {
      type: 'array',
      items: { type: 'string', format: 'uri' },
      description: 'URL изображений товара (минимум 3)',
    },
    stock_quantity: { type: 'integer', example: 25 },
    created_at: { type: 'string', format: 'date-time' },
  },
  required: [
    'id',
    'title',
    'description',
    'price',
    'rating',
    'images',
    'stock_quantity',
    'created_at',
  ],
} as const;

export const productSchema = { $id: 'Product', ...productBody } as const;

const productListBody = {
  type: 'object',
  properties: {
    items: { type: 'array', items: { $ref: 'Product#' } },
    meta: {
      type: 'object',
      properties: {
        total_items: { type: 'integer', example: 42 },
        total_pages: { type: 'integer', example: 4, description: '0, если товаров нет' },
        current_page: { type: 'integer', example: 1 },
        limit: { type: 'integer', example: 12 },
      },
      required: ['total_items', 'total_pages', 'current_page', 'limit'],
    },
  },
  required: ['items', 'meta'],
} as const;

export const productListResponseSchema = {
  $id: 'ProductListResponse',
  ...productListBody,
} as const;

const imageUrlSchema = {
  type: 'string',
  format: 'uri',
  pattern: '^https?://',
  maxLength: 2048,
  description: 'HTTP(S)-ссылка на изображение',
  example: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?w=800',
} as const;

const productFields = {
  title: {
    type: 'string',
    minLength: 1,
    maxLength: 200,
    pattern: '\\S',
    description: 'Название товара (не может состоять из одних пробелов)',
    example: 'Memory Foam Pet Bed',
  },
  description: {
    type: 'string',
    minLength: 1,
    maxLength: 5000,
    pattern: '\\S',
    description: 'Описание для аккордеона',
    example: 'Orthopedic memory foam bed with a removable, machine-washable cover.',
  },
  price: {
    type: 'number',
    minimum: 0.01,
    maximum: 99_999_999.99,
    description: 'Цена в долларах (до 2 знаков после запятой)',
    example: 64.5,
  },
  rating: {
    type: 'number',
    minimum: 0,
    maximum: 5,
    description: 'Рейтинг от 0 до 5',
    example: 4.8,
  },
  images: {
    type: 'array',
    minItems: 3,
    maxItems: 20,
    items: imageUrlSchema,
    description: 'Массив URL изображений (минимум 3 — для слайдера)',
  },
  stock_quantity: {
    type: 'integer',
    minimum: 0,
    maximum: 1_000_000,
    description: 'Количество на складе',
    example: 15,
  },
} as const;

export const createProductBodySchema = {
  type: 'object',
  additionalProperties: false,
  required: ['title', 'description', 'price', 'images', 'stock_quantity'],
  properties: {
    ...productFields,
    rating: { ...productFields.rating, default: 0 },
  },
} as const;

export const updateProductBodySchema = {
  type: 'object',
  additionalProperties: false,
  minProperties: 1,
  properties: productFields,
} as const;

export const listProductsQuerySchema = {
  type: 'object',
  additionalProperties: false,
  properties: {
    page: {
      type: 'integer',
      minimum: 1,
      default: 1,
      description: 'Номер страницы (с 1)',
    },
    limit: {
      type: 'integer',
      minimum: 1,
      maximum: 100,
      default: 12,
      description: 'Размер страницы (1..100)',
    },
    search: {
      type: 'string',
      maxLength: 200,
      description: 'Поиск по подстроке в title или description без учёта регистра (ILIKE)',
    },
    min_price: { type: 'number', minimum: 0, description: 'Минимальная цена (включительно)' },
    max_price: { type: 'number', minimum: 0, description: 'Максимальная цена (включительно)' },
    min_rating: {
      type: 'number',
      minimum: 0,
      maximum: 5,
      description: 'Минимальный рейтинг (включительно)',
    },
    sort_by: {
      type: 'string',
      enum: ['price', 'title'],
      default: 'title',
      description: 'Поле сортировки',
    },
    order: {
      type: 'string',
      enum: ['asc', 'desc'],
      default: 'asc',
      description: 'Направление сортировки',
    },
  },
} as const;

export const productIdParamsSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['id'],
  properties: {
    id: { type: 'string', format: 'uuid', description: 'UUID товара' },
  },
} as const;

const cacheHeader = {
  description: 'HIT — ответ взят из Redis, MISS — запрос выполнен к PostgreSQL и закэширован',
  schema: { type: 'string', enum: ['HIT', 'MISS'] },
} as const;

export const listProductsRouteSchema = {
  tags: ['Products'],
  summary: 'Каталог товаров (кэшируется в Redis)',
  description:
    'Фильтрация, поиск (ILIKE по title/description), сортировка и пагинация выполняются в PostgreSQL. ' +
    'Ответы кэшируются в Redis по нормализованному ключу `products:...` на CACHE_TTL_SECONDS (60–120 c). ' +
    'Заголовок X-Cache показывает, было ли попадание в кэш.',
  querystring: listProductsQuerySchema,
  response: {
    200: {
      ...productListBody,
      headers: { 'X-Cache': cacheHeader },
    },
    400: errorRef,
  },
} as const;

export const getProductRouteSchema = {
  tags: ['Products'],
  summary: 'Товар по ID',
  description: 'Карточка товара (кэшируется в Redis ключом `products:item:<id>`).',
  params: productIdParamsSchema,
  response: {
    200: {
      ...productBody,
      headers: { 'X-Cache': cacheHeader },
    },
    400: errorRef,
    404: errorRef,
  },
} as const;

export const createProductRouteSchema = {
  tags: ['Products'],
  summary: 'Создать товар (admin)',
  description:
    'Доступно только роли admin. После создания инвалидируется весь кэш каталога (products:*).',
  security: [{ bearerAuth: [] }],
  body: createProductBodySchema,
  response: {
    201: productSchema,
    400: errorRef,
    401: errorRef,
    403: errorRef,
  },
} as const;

export const updateProductRouteSchema = {
  tags: ['Products'],
  summary: 'Обновить товар (admin)',
  description:
    'Частичное обновление (передаются только изменяемые поля). Только роль admin. ' +
    'После обновления инвалидируется весь кэш каталога (products:*).',
  security: [{ bearerAuth: [] }],
  params: productIdParamsSchema,
  body: updateProductBodySchema,
  response: {
    200: productSchema,
    400: errorRef,
    401: errorRef,
    403: errorRef,
    404: errorRef,
  },
} as const;

export const deleteProductRouteSchema = {
  tags: ['Products'],
  summary: 'Удалить товар (admin)',
  description:
    'Только роль admin. Позиции корзины, ссылающиеся на товар, удаляются каскадно (ON DELETE CASCADE). ' +
    'После удаления инвалидируется весь кэш каталога (products:*).',
  security: [{ bearerAuth: [] }],
  params: productIdParamsSchema,
  response: {
    204: { type: 'null', description: 'Товар удалён' },
    400: errorRef,
    401: errorRef,
    403: errorRef,
    404: errorRef,
  },
} as const;
