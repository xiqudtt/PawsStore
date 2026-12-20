import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],

    env: {
      NODE_ENV: 'test',
      DATABASE_URL: 'postgresql://paws:paws@localhost:5432/paws_store_test',
      JWT_SECRET: 'test-secret-that-is-at-least-32-characters-long',
    },
    testTimeout: 10_000,
  },
});
