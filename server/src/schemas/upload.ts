import { errorRef } from './common.js';

export const uploadResponseSchema = {
  $id: 'UploadResponse',
  type: 'object',
  properties: {
    url: { type: 'string', format: 'uri', description: 'Публичный URL загруженного изображения' },
    path: { type: 'string', description: 'Путь объекта в bucket', example: '2026/12/uuid.jpg' },
    bucket: { type: 'string', example: 'product-images' },
    content_type: { type: 'string', example: 'image/jpeg' },
    size: { type: 'integer', description: 'Размер файла в байтах', example: 184320 },
  },
  required: ['url', 'path', 'bucket', 'content_type', 'size'],
} as const;

export const uploadRouteSchema = {
  tags: ['Upload'],
  summary: 'Загрузить изображение товара (admin)',
  description:
    'multipart/form-data с единственным файлом в поле `file` (JPEG, PNG, WebP или GIF, до MAX_UPLOAD_MB МБ). ' +
    'Файл загружается в публичный bucket Supabase Storage (SUPABASE_STORAGE_BUCKET), возвращается публичный URL, ' +
    'который можно добавить в массив images товара. Только роль admin. ' +
    'Если SUPABASE_URL / SUPABASE_KEY не настроены — 503.',
  security: [{ bearerAuth: [] }],
  consumes: ['multipart/form-data'],
  body: {
    type: 'object',
    required: ['file'],
    properties: {
      file: {
        type: 'string',
        format: 'binary',
        description: 'Файл изображения (JPEG, PNG, WebP, GIF)',
      },
    },
  },
  response: {
    201: uploadResponseSchema,
    400: errorRef,
    401: errorRef,
    403: errorRef,
    413: errorRef,
    502: errorRef,
    503: errorRef,
  },
} as const;
