import type { FastifyReply, FastifyRequest } from 'fastify';
import { unauthorized } from '../utils/errors.js';

export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  try {
    await request.jwtVerify();
  } catch (error) {
    const code =
      typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;

    if (code === 'FST_JWT_NO_AUTHORIZATION_IN_HEADER') {
      throw unauthorized('Требуется авторизация: передайте заголовок Authorization: Bearer <token>');
    }
    if (code === 'FST_JWT_AUTHORIZATION_TOKEN_EXPIRED') {
      throw unauthorized('Срок действия токена истёк');
    }
    throw unauthorized('Недействительный токен авторизации');
  }

  const payload = request.user;
  const user = await request.server.prisma.user.findUnique({
    where: { id: payload.sub },
    select: { id: true, email: true, role: true, createdAt: true },
  });

  if (!user) {
    throw unauthorized('Пользователь не найден');
  }

  request.authUser = user;
}
