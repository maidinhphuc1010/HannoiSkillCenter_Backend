import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { z } from 'zod';
import { execSync } from 'node:child_process';
import { resolve } from 'node:path';

/**
 * Vì `env.ts` gọi `process.exit(1)` ngay khi import nếu thiếu biến,
 * ta không thể import trực tiếp. Thay vào đó, ta test schema logic
 * bằng cách tái tạo schema và kiểm tra hành vi parse.
 *
 * Ngoài ra, ta test hành vi exit(1) bằng cách spawn subprocess.
 */

const emptyToUndefined = (v: unknown): unknown =>
    typeof v === 'string' && v.trim() === '' ? undefined : v;

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const envSchema = z.object({
    APP_NAME: z.string().min(1),
    APP_ENV: z.enum(['development', 'test', 'production']),
    FRONTEND_URL: z.string().url(),
    API_URL: z.string().url(),
    MONGODB_URI: z.string().min(1),
    JWT_SECRET: z.string().min(32),
    JWT_EXPIRES_IN: z.string().min(1),
    REFRESH_TOKEN_SECRET: z.string().min(32),
    REFRESH_TOKEN_EXPIRES_IN: z.string().min(1),
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    GOOGLE_CALLBACK_URL: optionalString,
    UPLOAD_DRIVER: z.string().min(1).default('local'),
    UPLOAD_DIR: z.string().min(1).default('./uploads'),
    MAX_PDF_SIZE_MB: z.coerce.number().int().min(1).default(20),
    MAX_IMAGE_SIZE_MB: z.coerce.number().int().min(1).default(5),
    MAIL_HOST: optionalString,
    MAIL_PORT: z.preprocess(
        emptyToUndefined,
        z.coerce.number().int().min(1).max(65535).optional(),
    ),
    MAIL_USER: optionalString,
    MAIL_PASSWORD: optionalString,
    MAIL_FROM: optionalString,
    ADMIN_EMAIL: z.string().email(),
    ADMIN_PASSWORD: z.string().min(8),
    ADMIN_NAME: z.string().min(1),
});

const validEnv = {
    APP_NAME: 'Test App',
    APP_ENV: 'development',
    FRONTEND_URL: 'http://localhost:5173',
    API_URL: 'http://localhost:3000',
    MONGODB_URI: 'mongodb://localhost:27017/test',
    JWT_SECRET: 'a'.repeat(32),
    JWT_EXPIRES_IN: '15m',
    REFRESH_TOKEN_SECRET: 'b'.repeat(32),
    REFRESH_TOKEN_EXPIRES_IN: '30d',
    ADMIN_EMAIL: 'admin@example.com',
    ADMIN_PASSWORD: 'password123',
    ADMIN_NAME: 'Admin',
};

describe('config/env.ts — Zod schema validation', () => {
    it('should parse valid env successfully', () => {
        const result = envSchema.safeParse(validEnv);
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.APP_NAME).toBe('Test App');
            expect(result.data.APP_ENV).toBe('development');
            expect(result.data.UPLOAD_DRIVER).toBe('local');
            expect(result.data.UPLOAD_DIR).toBe('./uploads');
            expect(result.data.MAX_PDF_SIZE_MB).toBe(20);
            expect(result.data.MAX_IMAGE_SIZE_MB).toBe(5);
        }
    });

    it('should fail when APP_NAME is missing', () => {
        const { APP_NAME, ...rest } = validEnv;
        const result = envSchema.safeParse(rest);
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('APP_NAME');
        }
    });

    it('should fail when APP_ENV is invalid', () => {
        const result = envSchema.safeParse({ ...validEnv, APP_ENV: 'staging' });
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('APP_ENV');
        }
    });

    it('should fail when JWT_SECRET is too short', () => {
        const result = envSchema.safeParse({ ...validEnv, JWT_SECRET: 'short' });
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('JWT_SECRET');
        }
    });

    it('should fail when MONGODB_URI is empty', () => {
        const result = envSchema.safeParse({ ...validEnv, MONGODB_URI: '' });
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('MONGODB_URI');
        }
    });

    it('should fail when ADMIN_EMAIL is not a valid email', () => {
        const result = envSchema.safeParse({ ...validEnv, ADMIN_EMAIL: 'not-an-email' });
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('ADMIN_EMAIL');
        }
    });

    it('should fail when ADMIN_PASSWORD is too short', () => {
        const result = envSchema.safeParse({ ...validEnv, ADMIN_PASSWORD: '1234567' });
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('ADMIN_PASSWORD');
        }
    });

    it('should accept optional Google OAuth fields as empty strings', () => {
        const result = envSchema.safeParse({
            ...validEnv,
            GOOGLE_CLIENT_ID: '',
            GOOGLE_CLIENT_SECRET: '',
            GOOGLE_CALLBACK_URL: '',
        });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.GOOGLE_CLIENT_ID).toBeUndefined();
            expect(result.data.GOOGLE_CLIENT_SECRET).toBeUndefined();
            expect(result.data.GOOGLE_CALLBACK_URL).toBeUndefined();
        }
    });

    it('should coerce MAX_PDF_SIZE_MB from string to number', () => {
        const result = envSchema.safeParse({ ...validEnv, MAX_PDF_SIZE_MB: '10' });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.MAX_PDF_SIZE_MB).toBe(10);
        }
    });

    it('should coerce MAIL_PORT from string to number', () => {
        const result = envSchema.safeParse({ ...validEnv, MAIL_PORT: '587' });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data.MAIL_PORT).toBe(587);
        }
    });

    it('should report multiple missing required fields', () => {
        const result = envSchema.safeParse({});
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('APP_NAME');
            expect(paths).toContain('MONGODB_URI');
            expect(paths).toContain('JWT_SECRET');
            expect(paths).toContain('ADMIN_EMAIL');
        }
    });

    it('should fail when FRONTEND_URL is not a valid URL', () => {
        const result = envSchema.safeParse({ ...validEnv, FRONTEND_URL: 'not-a-url' });
        expect(result.success).toBe(false);
        if (!result.success) {
            const paths = result.error.issues.map((i) => i.path[0]);
            expect(paths).toContain('FRONTEND_URL');
        }
    });
});

describe('config/env.ts — process.exit(1) khi thiếu biến', () => {
    it('should exit with code 1 when required env vars are missing', () => {
        // Spawn a subprocess that imports env.ts with empty environment
        // This verifies Requirement 18.2: process.exit(1) khi thiếu biến
        try {
            execSync(
                'npx tsx -e "import \'./src/config/env.ts\'"',
                {
                    cwd: resolve(import.meta.dirname, '../..'),
                    env: { ...process.env, APP_NAME: '', MONGODB_URI: '', JWT_SECRET: '', ADMIN_EMAIL: '' },
                    stdio: 'pipe',
                    timeout: 10_000,
                },
            );
            // If we reach here, the process did NOT exit — fail the test
            expect.fail('Expected process to exit with code 1 but it succeeded');
        } catch (err: unknown) {
            const error = err as { status: number; stderr?: Buffer };
            expect(error.status).toBe(1);
        }
    });

    it('should print missing variable names to stderr', () => {
        try {
            execSync(
                'npx tsx -e "import \'./src/config/env.ts\'"',
                {
                    cwd: resolve(import.meta.dirname, '../..'),
                    env: { ...process.env, APP_NAME: '', MONGODB_URI: '', JWT_SECRET: '', ADMIN_EMAIL: '', APP_ENV: 'development', FRONTEND_URL: 'http://localhost:5173', API_URL: 'http://localhost:3000', JWT_EXPIRES_IN: '15m', REFRESH_TOKEN_SECRET: 'b'.repeat(32), REFRESH_TOKEN_EXPIRES_IN: '30d', ADMIN_PASSWORD: 'password123', ADMIN_NAME: 'Admin' },
                    stdio: 'pipe',
                    timeout: 10_000,
                },
            );
            expect.fail('Expected process to exit with code 1');
        } catch (err: unknown) {
            const error = err as { status: number; stderr?: Buffer };
            expect(error.status).toBe(1);
            const stderr = error.stderr?.toString() ?? '';
            // Should mention the missing variables
            expect(stderr).toContain('APP_NAME');
            expect(stderr).toContain('MONGODB_URI');
            expect(stderr).toContain('JWT_SECRET');
        }
    });
});
