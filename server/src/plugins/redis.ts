import fp from 'fastify-plugin';
import { Redis } from 'ioredis';
import type { FastifyPluginAsync } from 'fastify';

export interface RedisPluginOptions {
  redisUrl: string;

  connectTimeoutMs?: number;
}

function waitForReady(redis: Redis, timeoutMs: number): Promise<void> {
  if (redis.status === 'ready') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      redis.off('ready', onReady);
      resolve();
    }, timeoutMs);
    const onReady = () => {
      clearTimeout(timer);
      resolve();
    };
    redis.once('ready', onReady);
  });
}

const redisPlugin: FastifyPluginAsync<RedisPluginOptions> = async (app, opts) => {
  const redis = new Redis(opts.redisUrl, {
    lazyConnect: true,

    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 5_000,
    retryStrategy: (times) => Math.min(times * 250, 3_000),
  });

  let lastErrorLoggedAt = 0;
  redis.on('error', (error: Error) => {
    const now = Date.now();

    if (now - lastErrorLoggedAt > 5_000) {
      lastErrorLoggedAt = now;
      app.log.warn({ err: error.message }, 'Redis недоступен — кэш каталога временно отключён');
    }
  });
  redis.on('ready', () => {
    app.log.info('Redis connected');
  });

  void redis.connect().catch((error: unknown) => {
    const message = error instanceof Error ? error.message : String(error);
    app.log.warn({ err: message }, 'Не удалось подключиться к Redis при старте');
  });
  await waitForReady(redis, opts.connectTimeoutMs ?? 1_500);

  app.decorate('redis', redis);

  app.addHook('onClose', async () => {
    if (redis.status === 'ready') {
      try {
        await redis.quit();
        return;
      } catch {}
    }
    redis.disconnect();
  });
};

export default fp(redisPlugin, { name: 'redis' });
