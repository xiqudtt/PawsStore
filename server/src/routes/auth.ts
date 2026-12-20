import type { FastifyPluginAsync } from 'fastify';
import {
  loginRouteSchema,
  meRouteSchema,
  registerRouteSchema,
} from '../schemas/auth.js';
import { AuthService } from '../services/auth.service.js';
import { signAccessToken } from '../utils/jwt.js';
import { serializeUser } from '../utils/serialize.js';

interface RegisterBody {
  email: string;
  password: string;
}

interface LoginBody {
  email: string;
  password: string;
}

export const authRoutes: FastifyPluginAsync = async (app) => {
  const authService = new AuthService({
    prisma: app.prisma,
    bcryptRounds: app.config.BCRYPT_ROUNDS,
    signToken: (payload) => signAccessToken(app, payload),
  });

  app.post<{ Body: RegisterBody }>(
    '/register',
    { schema: registerRouteSchema },
    async (request, reply) => {
      const result = await authService.register(request.body);
      return reply.code(201).send(result);
    },
  );

  app.post<{ Body: LoginBody }>(
    '/login',
    { schema: loginRouteSchema },
    async (request) => authService.login(request.body),
  );

  app.get(
    '/me',
    { schema: meRouteSchema, preHandler: app.authenticate },
    async (request) => {
      return serializeUser(request.authUser!);
    },
  );
};
