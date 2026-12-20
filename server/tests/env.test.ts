import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from '../src/config/env.js';

const validEnv = {
  DATABASE_URL: 'postgresql://paws:paws@localhost:5432/paws_store',
  JWT_SECRET: 'a'.repeat(32),
} satisfies NodeJS.ProcessEnv;

describe('loadConfig', () => {
  it('loads minimal valid configuration and applies defaults', () => {
    const config = loadConfig({ ...validEnv });
    expect(config.NODE_ENV).toBe('development');
    expect(config.PORT).toBe(3000);
    expect(config.HOST).toBe('0.0.0.0');
    expect(config.LOG_LEVEL).toBe('info');
    expect(config.REDIS_URL).toBe('redis://localhost:6379');
    expect(config.JWT_EXPIRES_IN).toBe('7d');
    expect(config.BCRYPT_ROUNDS).toBe(10);
    expect(config.CORS_ORIGIN).toBe('*');
    expect(config.CACHE_TTL_SECONDS).toBe(90);
    expect(config.SUPABASE_STORAGE_BUCKET).toBe('product-images');
    expect(config.MAX_UPLOAD_MB).toBe(5);
    expect(config.SUPABASE_URL).toBeUndefined();
    expect(config.SUPABASE_KEY).toBeUndefined();
  });

  it('requires DATABASE_URL with a PostgreSQL protocol', () => {
    expect(() => loadConfig({ JWT_SECRET: 'a'.repeat(32) })).toThrow(ConfigError);
    expect(() => loadConfig({ ...validEnv, DATABASE_URL: 'mysql://localhost/db' })).toThrow(
      /DATABASE_URL/,
    );
  });

  it('requires JWT_SECRET of at least 32 characters', () => {
    expect(() => loadConfig({ ...validEnv, JWT_SECRET: 'short' })).toThrow(/JWT_SECRET/);
    expect(() => loadConfig({ ...validEnv, JWT_SECRET: 'a'.repeat(31) })).toThrow(ConfigError);
    expect(loadConfig({ ...validEnv, JWT_SECRET: 'a'.repeat(32) }).JWT_SECRET).toHaveLength(32);
  });

  it('enforces the 60..120 seconds range for CACHE_TTL_SECONDS', () => {
    expect(loadConfig({ ...validEnv, CACHE_TTL_SECONDS: '60' }).CACHE_TTL_SECONDS).toBe(60);
    expect(loadConfig({ ...validEnv, CACHE_TTL_SECONDS: '120' }).CACHE_TTL_SECONDS).toBe(120);
    expect(() => loadConfig({ ...validEnv, CACHE_TTL_SECONDS: '59' })).toThrow(ConfigError);
    expect(() => loadConfig({ ...validEnv, CACHE_TTL_SECONDS: '121' })).toThrow(ConfigError);
    expect(() => loadConfig({ ...validEnv, CACHE_TTL_SECONDS: 'abc' })).toThrow(ConfigError);
  });

  it('validates NODE_ENV, LOG_LEVEL, PORT and numeric variables', () => {
    expect(() => loadConfig({ ...validEnv, NODE_ENV: 'staging' })).toThrow(ConfigError);
    expect(() => loadConfig({ ...validEnv, LOG_LEVEL: 'verbose' })).toThrow(ConfigError);
    expect(() => loadConfig({ ...validEnv, PORT: '70000' })).toThrow(ConfigError);
    expect(() => loadConfig({ ...validEnv, BCRYPT_ROUNDS: '3' })).toThrow(ConfigError);
    expect(() => loadConfig({ ...validEnv, MAX_UPLOAD_MB: '0' })).toThrow(ConfigError);
    expect(loadConfig({ ...validEnv, NODE_ENV: 'production', LOG_LEVEL: 'warn' })).toMatchObject({
      NODE_ENV: 'production',
      LOG_LEVEL: 'warn',
    });
  });

  it('requires SUPABASE_URL and SUPABASE_KEY to be set together', () => {
    expect(() => loadConfig({ ...validEnv, SUPABASE_URL: 'https://x.supabase.co' })).toThrow(
      /SUPABASE/,
    );
    expect(() => loadConfig({ ...validEnv, SUPABASE_KEY: 'sb_secret_x' })).toThrow(/SUPABASE/);
    expect(() =>
      loadConfig({
        ...validEnv,
        SUPABASE_URL: 'ftp://x',
        SUPABASE_KEY: 'sb_secret_x',
      }),
    ).toThrow(/SUPABASE_URL/);

    const config = loadConfig({
      ...validEnv,
      SUPABASE_URL: 'https://project.supabase.co',
      SUPABASE_KEY: 'sb_secret_x',
    });
    expect(config.SUPABASE_URL).toBe('https://project.supabase.co');
    expect(config.SUPABASE_KEY).toBe('sb_secret_x');
  });

  it('treats empty strings as unset for optional variables', () => {
    const config = loadConfig({
      ...validEnv,
      CORS_ORIGIN: '',
      SUPABASE_URL: '  ',
      SUPABASE_KEY: '',
      PORT: '',
    });
    expect(config.CORS_ORIGIN).toBe('*');
    expect(config.PORT).toBe(3000);
    expect(config.SUPABASE_URL).toBeUndefined();
  });
});
