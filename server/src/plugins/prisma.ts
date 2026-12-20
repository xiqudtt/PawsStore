import { PrismaPg } from '@prisma/adapter-pg';
import fp from 'fastify-plugin';
import type { FastifyPluginAsync } from 'fastify';
import { PrismaClient } from '@prisma/client';

export interface PrismaPluginOptions {
  databaseUrl: string;
  logQueries?: boolean;
  maxConnections?: number;
}

const prismaPlugin: FastifyPluginAsync<PrismaPluginOptions> = async (app, opts) => {
  const adapter = new PrismaPg({
    connectionString: opts.databaseUrl,
    max: opts.maxConnections ?? 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });

  const prisma = new PrismaClient({
    adapter,
    log: opts.logQueries ? ['query', 'warn', 'error'] : ['warn', 'error'],
  });

  await prisma.$connect();
  app.decorate('prisma', prisma);

  app.addHook('onClose', async () => {
    await prisma.$disconnect();
  });

  app.log.info('Prisma connected to PostgreSQL');
};

export default fp(prismaPlugin, { name: 'prisma' });
