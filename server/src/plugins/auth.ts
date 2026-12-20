import fp from 'fastify-plugin';
import jwt from '@fastify/jwt';
import type { FastifyPluginAsync } from 'fastify';
import { authenticate } from '../middleware/authenticate.js';
import { requireRole } from '../middleware/require-role.js';

export interface AuthPluginOptions {
  secret: string;
  expiresIn: string;
}

const authPlugin: FastifyPluginAsync<AuthPluginOptions> = async (app, opts) => {
  await app.register(jwt, {
    secret: opts.secret,
    sign: {
      expiresIn: opts.expiresIn,
    },
  });

  app.decorateRequest('authUser', null);
  app.decorate('authenticate', authenticate);
  app.decorate('requireRole', requireRole);
};

export default fp(authPlugin, { name: 'auth', dependencies: ['prisma'] });
