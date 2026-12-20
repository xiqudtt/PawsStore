import 'dotenv/config';

export type NodeEnv = 'development' | 'test' | 'production';

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

export interface AppConfig {
  NODE_ENV: NodeEnv;
  PORT: number;
  HOST: string;
  LOG_LEVEL: LogLevel;

  DATABASE_URL: string;

  REDIS_URL: string;
  JWT_SECRET: string;

  JWT_EXPIRES_IN: string;
  BCRYPT_ROUNDS: number;

  CORS_ORIGIN: string;

  CACHE_TTL_SECONDS: number;

  SUPABASE_URL?: string;

  SUPABASE_KEY?: string;
  SUPABASE_STORAGE_BUCKET: string;
  MAX_UPLOAD_MB: number;
}

export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

function readString(raw: NodeJS.ProcessEnv, name: string): string | undefined {
  const value = raw[name];
  if (value === undefined) return undefined;
  const trimmed = value.trim();
  return trimmed === '' ? undefined : trimmed;
}

function requiredString(raw: NodeJS.ProcessEnv, name: string): string {
  const value = readString(raw, name);
  if (!value) throw new ConfigError(`Не задана обязательная переменная окружения ${name}`);
  return value;
}

function intVar(
  raw: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  bounds: { min: number; max: number },
): number {
  const value = readString(raw, name);
  if (value === undefined) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < bounds.min || parsed > bounds.max) {
    throw new ConfigError(
      `Переменная ${name} должна быть целым числом в диапазоне ${bounds.min}..${bounds.max} (получено: "${value}")`,
    );
  }
  return parsed;
}

function assertProtocol(name: string, value: string, protocols: string[]): void {
  const ok = protocols.some((protocol) => value.startsWith(protocol));
  if (!ok) {
    throw new ConfigError(`Переменная ${name} должна начинаться с ${protocols.join(' или ')}`);
  }
}

export function loadConfig(raw: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnvValue = readString(raw, 'NODE_ENV') ?? 'development';
  if (nodeEnvValue !== 'development' && nodeEnvValue !== 'test' && nodeEnvValue !== 'production') {
    throw new ConfigError('NODE_ENV должен быть одним из: development, test, production');
  }

  const logLevelValue = readString(raw, 'LOG_LEVEL') ?? 'info';
  if (!(LOG_LEVELS as readonly string[]).includes(logLevelValue)) {
    throw new ConfigError(`LOG_LEVEL должен быть одним из: ${LOG_LEVELS.join(', ')}`);
  }

  const databaseUrl = requiredString(raw, 'DATABASE_URL');
  assertProtocol('DATABASE_URL', databaseUrl, ['postgresql://', 'postgres://']);

  const redisUrl = readString(raw, 'REDIS_URL') ?? 'redis://localhost:6379';
  assertProtocol('REDIS_URL', redisUrl, ['redis://', 'rediss://', 'redis+unix://']);

  const jwtSecret = requiredString(raw, 'JWT_SECRET');
  if (jwtSecret.length < 32) {
    throw new ConfigError('JWT_SECRET должен содержать минимум 32 символа');
  }

  const supabaseUrl = readString(raw, 'SUPABASE_URL');
  const supabaseKey = readString(raw, 'SUPABASE_KEY');
  if ((supabaseUrl && !supabaseKey) || (!supabaseUrl && supabaseKey)) {
    throw new ConfigError('SUPABASE_URL и SUPABASE_KEY должны быть заданы вместе (или обе пусты)');
  }
  if (supabaseUrl) assertProtocol('SUPABASE_URL', supabaseUrl, ['https://', 'http://']);

  return {
    NODE_ENV: nodeEnvValue,
    PORT: intVar(raw, 'PORT', 3000, { min: 1, max: 65535 }),
    HOST: readString(raw, 'HOST') ?? '0.0.0.0',
    LOG_LEVEL: logLevelValue as LogLevel,
    DATABASE_URL: databaseUrl,
    REDIS_URL: redisUrl,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: readString(raw, 'JWT_EXPIRES_IN') ?? '7d',
    BCRYPT_ROUNDS: intVar(raw, 'BCRYPT_ROUNDS', 10, { min: 4, max: 15 }),
    CORS_ORIGIN: readString(raw, 'CORS_ORIGIN') ?? '*',
    CACHE_TTL_SECONDS: intVar(raw, 'CACHE_TTL_SECONDS', 90, { min: 60, max: 120 }),
    ...(supabaseUrl && supabaseKey ? { SUPABASE_URL: supabaseUrl, SUPABASE_KEY: supabaseKey } : {}),
    SUPABASE_STORAGE_BUCKET: readString(raw, 'SUPABASE_STORAGE_BUCKET') ?? 'product-images',
    MAX_UPLOAD_MB: intVar(raw, 'MAX_UPLOAD_MB', 5, { min: 1, max: 20 }),
  };
}

export const env: AppConfig = loadConfig();
