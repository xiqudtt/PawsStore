import type { FastifyReply, FastifyRequest } from 'fastify';
import type { Role } from '@prisma/client';
import { forbidden, unauthorized } from '../utils/errors.js';

export function requireRole(...roles: Role[]) {
  return async function roleGuard(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
    const user = request.authUser;
    if (!user) {
      throw unauthorized();
    }
    if (!roles.includes(user.role)) {
      throw forbidden(`Доступ запрещён: требуется роль ${roles.join(' или ')}`);
    }
  };
}
