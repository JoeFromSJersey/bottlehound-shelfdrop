import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['server/**/*.test.ts', 'src/**/*.test.ts'],
    env: {
      SHELFDROP_ALLOW_MOCK_EXTRACTOR: '1',
    },
  },
});