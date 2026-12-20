import type { Role } from '@prisma/client';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
}

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  createdAt: Date;
}

export interface UserDto {
  id: string;
  email: string;
  role: Role;
  created_at: string;
}
