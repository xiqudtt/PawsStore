export const errorResponseSchema = {
  $id: 'ErrorResponse',
  type: 'object',
  description: 'Стандартный ответ с ошибкой',
  properties: {
    statusCode: { type: 'integer', example: 400 },
    error: { type: 'string', example: 'Bad Request' },
    message: { type: 'string', example: 'Неверный промокод' },
    details: {
      type: 'array',
      description: 'Детали ошибки валидации (поле и причина)',
      items: {
        type: 'object',
        properties: {
          field: { type: 'string', example: 'email' },
          message: { type: 'string', example: "must match format \"email\"" },
        },
        required: ['field', 'message'],
      },
    },
  },
  required: ['statusCode', 'error', 'message'],
} as const;

export const errorRef = { $ref: 'ErrorResponse#' } as const;

export interface ValidationDetail {
  field: string;
  message: string;
}
