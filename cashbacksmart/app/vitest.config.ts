import { defineConfig } from 'vitest/config';
import path from 'path';
export default defineConfig({
  resolve: { alias: { '@': path.resolve(__dirname) } },
  test: {
    include: ['tests/**/*.test.ts'],
    globalSetup: ['tests/global-setup.ts'],
    env: { DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgres://postgres@localhost:5433/cashbacksmart_test', AUTH_SECRET: 'test-secret', REQUIRE_PHONE_VERIFICATION: '1' },
    fileParallelism: false,
    testTimeout: 30000,
  },
});
