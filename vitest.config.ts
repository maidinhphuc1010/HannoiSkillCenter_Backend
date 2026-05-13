import { defineConfig } from 'vitest/config';

export default defineConfig({
    test: {
        environment: 'node',
        globals: true,
        hookTimeout: 30_000,
        testTimeout: 30_000,
        include: ['src/**/*.test.ts', 'src/**/*.spec.ts'],
    },
});
