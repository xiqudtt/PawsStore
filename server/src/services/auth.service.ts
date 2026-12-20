import type { PrismaClient, User } from '@prisma/client';
import type { JwtPayload, UserDto } from '../types/auth.js';
import { conflict, unauthorized } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/password.js';
import { isPrismaError } from '../utils/prisma-errors.js';
import { serializeUser } from '../utils/serialize.js';

export interface AuthServiceDeps {
  prisma: PrismaClient;
  bcryptRounds: number;
  signToken: (payload: JwtPayload) => string;
}

export interface RegisterInput {
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface AuthResult {
  token: string;
  user: UserDto;
}

type PublicUser = Pick<User, 'id' | 'email' | 'role' | 'createdAt'>;

const publicUserSelect = {
  id: true,
  email: true,
  role: true,
  createdAt: true,
} as const;

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

export class AuthService {
  private dummyHashPromise: Promise<string> | null = null;

  constructor(private readonly deps: AuthServiceDeps) {}

  async register(input: RegisterInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);

    const existing = await this.deps.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      throw conflict('Пользователь с таким email уже зарегистрирован');
    }

    const passwordHash = await hashPassword(input.password, this.deps.bcryptRounds);

    try {
      const user = await this.deps.prisma.user.create({
        data: {
          email,
          passwordHash,
          role: 'customer',
          cart: { create: {} },
        },
        select: publicUserSelect,
      });
      return this.buildAuthResult(user);
    } catch (error) {
      if (isPrismaError(error, 'P2002')) {
        throw conflict('Пользователь с таким email уже зарегистрирован');
      }
      throw error;
    }
  }

  async login(input: LoginInput): Promise<AuthResult> {
    const email = normalizeEmail(input.email);
    const user = await this.deps.prisma.user.findUnique({ where: { email } });

    if (!user) {
      await verifyPassword(input.password, await this.getDummyHash());
      throw unauthorized('Неверный email или пароль');
    }

    const passwordMatches = await verifyPassword(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw unauthorized('Неверный email или пароль');
    }

    return this.buildAuthResult(user);
  }

  private buildAuthResult(user: PublicUser): AuthResult {
    return {
      token: this.deps.signToken({ sub: user.id, email: user.email, role: user.role }),
      user: serializeUser(user),
    };
  }

  private getDummyHash(): Promise<string> {
    this.dummyHashPromise ??= hashPassword(
      'timing-equalization-dummy-password',
      this.deps.bcryptRounds,
    );
    return this.dummyHashPromise;
  }
}
