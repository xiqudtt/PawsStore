import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import { withTimeout } from '../utils/async.js';

type CheckStatus = 'up' | 'down';
type HealthStatus = 'ok' | 'degraded' | 'error';

const healthRouteSchema = {
  tags: ['Health'],
  summary: 'Проверка состояния сервиса',
  description:
    'Проверяет подключение к PostgreSQL (SELECT 1) и Redis (PING). ' +
    '200 — БД доступна (статус ok, либо degraded, если Redis недоступен и кэш работает в деградированном режиме). ' +
    '503 — БД недоступна. Используется как health check на Render.',
  response: {
    200: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['ok', 'degraded', 'error'] },
        timestamp: { type: 'string', format: 'date-time' },
        uptime_seconds: { type: 'integer' },
        checks: {
          type: 'object',
          properties: {
            database: { type: 'string', enum: ['up', 'down'] },
            redis: { type: 'string', enum: ['up', 'down'] },
          },
          required: ['database', 'redis'],
        },
      },
      required: ['status', 'timestamp', 'uptime_seconds', 'checks'],
    },
    503: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['error'] },
        timestamp: { type: 'string', format: 'date-time' },
        uptime_seconds: { type: 'integer' },
        checks: {
          type: 'object',
          properties: {
            database: { type: 'string', enum: ['up', 'down'] },
            redis: { type: 'string', enum: ['up', 'down'] },
          },
          required: ['database', 'redis'],
        },
      },
      required: ['status', 'timestamp', 'uptime_seconds', 'checks'],
    },
  },
} as const;

async function healthHandler(request: FastifyRequest, reply: FastifyReply) {
  const { prisma, redis, log } = request.server;

  let database: CheckStatus = 'down';
  try {
    await withTimeout(prisma.$queryRaw`SELECT 1`, 3_000);
    database = 'up';
  } catch (error) {
    log.warn({ err: error }, 'Health check: PostgreSQL недоступна');
  }

  let redisStatus: CheckStatus = 'down';
  if (redis.status === 'ready') {
    try {
      const pong = await withTimeout(redis.ping(), 1_000);
      redisStatus = pong === 'PONG' ? 'up' : 'down';
    } catch (error) {
      log.warn({ err: error }, 'Health check: Redis не отвечает');
    }
  }

  const status: HealthStatus =
    database === 'down' ? 'error' : redisStatus === 'up' ? 'ok' : 'degraded';

  return reply.code(database === 'up' ? 200 : 503).send({
    status,
    timestamp: new Date().toISOString(),
    uptime_seconds: Math.round(process.uptime()),
    checks: { database, redis: redisStatus },
  });
}

export const healthRoutes: FastifyPluginAsync = async (app) => {
  app.get('/', { schema: { hide: true }, logLevel: 'warn' }, async (_request, reply) => {
    return reply.redirect('/docs', 302);
  });
  app.get('/health', { schema: healthRouteSchema, logLevel: 'warn' }, healthHandler);
  app.get(
    '/api/health',
    { schema: { ...healthRouteSchema, hide: true }, logLevel: 'warn' },
    healthHandler,
  );
};
