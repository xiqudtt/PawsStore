import { compare, hash } from 'bcryptjs';

export const BCRYPT_MAX_PASSWORD_BYTES = 72;

export function hashPassword(plain: string, rounds: number): Promise<string> {
  return hash(plain, rounds);
}

export async function verifyPassword(plain: string, passwordHash: string): Promise<boolean> {
  try {
    return await compare(plain, passwordHash);
  } catch {
    return false;
  }
}
