import type { FastifyBaseLogger } from 'fastify';
import type { Redis } from 'ioredis';
import { PRODUCTS_CACHE_PREFIX } from '../utils/cache-key.js';

export class CatalogCache {
  constructor(
    private readonly redis: Redis,
    private readonly ttlSeconds: number,
    private readonly log: FastifyBaseLogger,
  ) {}

  get isReady(): boolean {
    return this.redis.status === 'ready';
  }

  async get<T>(key: string): Promise<T | null> {
    if (!this.isReady) return null;
    try {
      const raw = await this.redis.get(key);
      return raw === null ? null : (JSON.parse(raw) as T);
    } catch (error) {
      this.log.warn({ err: error, key }, 'Не удалось прочитать значение из Redis');
      return null;
    }
  }

  async set(key: string, value: unknown): Promise<void> {
    if (!this.isReady) return;
    try {
      await this.redis.set(key, JSON.stringify(value), 'EX', this.ttlSeconds);
    } catch (error) {
      this.log.warn({ err: error, key }, 'Не удалось записать значение в Redis');
    }
  }

  async invalidateAll(): Promise<number> {
    if (!this.isReady) {
      this.log.warn('Redis недоступен — инвалидация кэша каталога пропущена (устаревшие ключи истекут по TTL)');
      return 0;
    }

    const pattern = `${PRODUCTS_CACHE_PREFIX}*`;
    let cursor = '0';
    let deleted = 0;
    const keys: string[] = [];

    try {
      do {
        const [nextCursor, batch] = await this.redis.scan(cursor, 'MATCH', pattern, 'COUNT', 200);
        cursor = nextCursor;
        keys.push(...batch);
      } while (cursor !== '0');

      const chunkSize = 500;
      for (let i = 0; i < keys.length; i += chunkSize) {
        const chunk = keys.slice(i, i + chunkSize);
        if (chunk.length > 0) {
          deleted += await this.redis.del(...chunk);
        }
      }
    } catch (error) {
      this.log.warn({ err: error }, 'Не удалось инвалидировать кэш каталога в Redis');
      return deleted;
    }

    if (deleted > 0) {
      this.log.info({ deleted, pattern }, 'Кэш каталога инвалидирован');
    }
    return deleted;
  }
}
