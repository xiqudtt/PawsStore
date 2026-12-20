import { randomUUID } from 'node:crypto';
import cors, { type FastifyCorsOptions } from '@fastify/cors';
import multipart from '@fastify/multipart';
import Fastify, {
  type FastifyError,
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
  type ValidationResult,
} from 'fastify';
import { env, type AppConfig } from './config/env.js';
import authPlugin from './plugins/auth.js';
import prismaPlugin from './plugins/prisma.js';
import redisPlugin from './plugins/redis.js';
import swaggerPlugin from './plugins/swagger.js';
import { authRoutes } from './routes/auth.js';
import { cartRoutes } from './routes/cart.js';
import { healthRoutes } from './routes/health.js';
import { productRoutes } from './routes/products.js';
import { uploadRoutes } from './routes/upload.js';
import { authResponseSchema, userSchema } from './schemas/auth.js';
import { cartItemSchema, cartSchema } from './schemas/cart.js';
import { errorResponseSchema, type ValidationDetail } from './schemas/common.js';
import { productListResponseSchema, productSchema } from './schemas/product.js';
import { uploadResponseSchema } from './schemas/upload.js';
import { createStorageService } from './services/storage.service.js';
import { AppError, isAppError, statusText } from './utils/errors.js';
import { prismaErrorCode } from './utils/prisma-errors.js';

const sharedSchemas = [
  errorResponseSchema,
  userSchema,
  authResponseSchema,
  productSchema,
  productListResponseSchema,
  cartItemSchema,
  cartSchema,
  uploadResponseSchema,
];

function buildLoggerOptions(config: AppConfig): FastifyServerOptions['logger'] {
  const redact = ['req.headers.authorization'];
  if (config.NODE_ENV === 'development') {
    return {
      level: config.LOG_LEVEL,
      redact,
      transport: {
        target: 'pino-pretty',
        options: { colorize: true, translateTime: 'HH:MM:ss', ignore: 'pid,hostname' },
      },
    };
  }
  return { level: config.LOG_LEVEL, redact };
}

export function buildCorsOptions(originSetting: string): FastifyCorsOptions {
  const origins = originSetting
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  const allowAll = origins.length === 0 || origins.includes('*');

  return {
    origin: allowAll ? '*' : origins,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    exposedHeaders: ['X-Cache'],
    credentials: false,
    maxAge: 86_400,
  };
}

function validationDetails(validation: ValidationResult[] | undefined): ValidationDetail[] {
  if (!validation) return [];
  return validation.map((item) => {
    const path = item.instancePath
      ? item.instancePath.replace(/^\//, '').replaceAll('/', '.')
      : '';
    const missing = (item.params as { missingProperty?: unknown } | undefined)?.missingProperty;
    const missingProperty = typeof missing === 'string' ? missing : undefined;
    const field = path && missingProperty ? `${path}.${missingProperty}` : path || missingProperty || 'request';
    return { field, message: item.message ?? 'Некорректное значение' };
  });
}

function errorResponse(statusCode: number, message: string, details?: ValidationDetail[]) {
  return {
    statusCode,
    error: statusText(statusCode),
    message,
    ...(details && details.length > 0 ? { details } : {}),
  };
}

export async function buildApp(config: AppConfig = env): Promise<FastifyInstance> {
  const app = Fastify({
    logger: config.NODE_ENV === 'test' ? false : buildLoggerOptions(config),
    trustProxy: true,
    routerOptions: { ignoreTrailingSlash: true },
    bodyLimit: 1_048_576,
    genReqId: () => randomUUID(),

    ajv: {
      customOptions: {
        allErrors: true,
        keywords: [{ keyword: 'example', valid: true }],
      },
    },
  });

  app.decorate('config', config);

  app.addHook('preValidation', async (request) => {
    const query = request.query;
    if (query && typeof query === 'object') {
      const record = query as Record<string, unknown>;
      for (const key of Object.keys(record)) {
        const value = record[key];
        if (typeof value === 'string' && value.trim() === '') {
          delete record[key];
        }
      }
    }
  });

  await app.register(swaggerPlugin, { routePrefix: '/docs' });
  await app.register(cors, buildCorsOptions(config.CORS_ORIGIN));

  await app.register(multipart, {
    limits: {
      fileSize: config.MAX_UPLOAD_MB * 1024 * 1024,
      files: 1,
      fields: 5,
    },
  });

  for (const schema of sharedSchemas) {
    app.addSchema(schema);
  }

  await app.register(prismaPlugin, { databaseUrl: config.DATABASE_URL });
  await app.register(redisPlugin, { redisUrl: config.REDIS_URL, connectTimeoutMs: 1_500 });
  await app.register(authPlugin, { secret: config.JWT_SECRET, expiresIn: config.JWT_EXPIRES_IN });

  app.decorate('storage', createStorageService(config));

  app.setErrorHandler((error: FastifyError, request: FastifyRequest, reply: FastifyReply) => {
    if (isAppError(error)) {
      const appError: AppError = error;
      if (appError.statusCode >= 500) {
        request.log.error({ err: appError }, 'Ошибка при обработке запроса');
      }
      if (appError.statusCode === 401) {
        reply.header('WWW-Authenticate', 'Bearer');
      }
      const details = Array.isArray(appError.details)
        ? (appError.details as ValidationDetail[])
        : undefined;
      return reply
        .code(appError.statusCode)
        .send(errorResponse(appError.statusCode, appError.message, details));
    }

    if (error.validation) {
      const details = validationDetails(error.validation);
      return reply
        .code(400)
        .send(errorResponse(400, 'Ошибка валидации запроса', details));
    }

    if (error.code === 'FST_REQ_FILE_TOO_LARGE') {
      return reply
        .code(413)
        .send(errorResponse(413, `Файл слишком большой. Максимальный размер: ${config.MAX_UPLOAD_MB} МБ`));
    }

    const prismaCode = prismaErrorCode(error);
    if (prismaCode === 'P2025') {
      return reply.code(404).send(errorResponse(404, 'Ресурс не найден'));
    }
    if (prismaCode === 'P2002') {
      return reply.code(409).send(errorResponse(409, 'Ресурс с такими уникальными данными уже существует'));
    }
    if (prismaCode === 'P2003') {
      return reply.code(409).send(errorResponse(409, 'Операция нарушает целостность данных'));
    }

    const rawStatus = (error as { statusCode?: unknown }).statusCode;
    const statusCode =
      typeof rawStatus === 'number' && rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500;

    if (statusCode >= 500) {
      request.log.error({ err: error }, 'Необработанная ошибка');
      return reply.code(500).send(errorResponse(500, 'Внутренняя ошибка сервера'));
    }

    if (statusCode === 401) {
      reply.header('WWW-Authenticate', 'Bearer');
    }
    return reply.code(statusCode).send(errorResponse(statusCode, error.message));
  });

  app.setNotFoundHandler((request, reply) => {
    void reply
      .code(404)
      .send(errorResponse(404, `Маршрут ${request.method} ${request.url} не найден`));
  });

  await app.register(healthRoutes);
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(productRoutes);
  await app.register(cartRoutes);
  await app.register(uploadRoutes);

  return app;
}
