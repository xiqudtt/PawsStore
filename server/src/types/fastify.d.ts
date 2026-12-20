import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Redis } from 'ioredis';
import type { AppConfig } from '../config/env.js';
import type { PrismaClient, Role } from '@prisma/client';
import type { StorageService } from '../services/storage.service.js';
import type { AuthUser, JwtPayload } from './auth.js';

declare module 'fastify' {
  interface FastifyInstance {
    config: AppConfig;
    prisma: PrismaClient;
    redis: Redis;
    storage: StorageService | null;

    authenticate: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;

    requireRole: (...roles: Role[]) => (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }

  interface FastifyRequest {
    authUser: AuthUser | null;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: JwtPayload;
    user: JwtPayload;
  }
}
