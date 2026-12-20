import type { FastifyInstance } from 'fastify';
import type { JwtPayload } from '../types/auth.js';

export function signAccessToken(app: FastifyInstance, payload: JwtPayload): string {
  return app.jwt.sign(payload);
}
