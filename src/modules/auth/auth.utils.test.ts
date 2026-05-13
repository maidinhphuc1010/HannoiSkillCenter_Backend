// modules/auth/auth.utils.test.ts
// Unit tests cho tiện ích JWT + bcrypt + sha256.
import { describe, it, expect, vi, beforeAll } from 'vitest';

// Mock env trước khi import module
vi.mock('../../config/env.js', () => ({
    env: {
        JWT_SECRET: 'test-jwt-secret-that-is-at-least-32-chars-long!!',
        JWT_EXPIRES_IN: '15m',
        REFRESH_TOKEN_SECRET: 'test-refresh-secret-that-is-at-least-32-chars!!',
        REFRESH_TOKEN_EXPIRES_IN: '7d',
    },
}));

import {
    signAccessToken,
    signRefreshToken,
    verifyAccessToken,
    verifyRefreshToken,
    hashPassword,
    comparePassword,
    hashRefreshToken,
} from './auth.utils.js';

describe('auth.utils', () => {
    describe('signAccessToken / verifyAccessToken', () => {
        it('should sign and verify an access token with sub and role', () => {
            const payload = { sub: 'user-123', role: 'admin' };
            const token = signAccessToken(payload);

            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3); // JWT format

            const decoded = verifyAccessToken(token);
            expect(decoded.sub).toBe('user-123');
            expect(decoded.role).toBe('admin');
            expect(decoded.exp).toBeDefined();
            expect(decoded.iat).toBeDefined();
        });

        it('should throw on invalid access token', () => {
            expect(() => verifyAccessToken('invalid.token.here')).toThrow();
        });

        it('should throw when verifying access token with refresh secret', () => {
            const payload = { sub: 'user-1' };
            const refreshToken = signRefreshToken(payload);
            // Access token verification should fail for a refresh token
            expect(() => verifyAccessToken(refreshToken)).toThrow();
        });
    });

    describe('signRefreshToken / verifyRefreshToken', () => {
        it('should sign and verify a refresh token with sub', () => {
            const payload = { sub: 'user-456' };
            const token = signRefreshToken(payload);

            expect(typeof token).toBe('string');
            expect(token.split('.')).toHaveLength(3);

            const decoded = verifyRefreshToken(token);
            expect(decoded.sub).toBe('user-456');
            expect(decoded.exp).toBeDefined();
        });

        it('should throw on invalid refresh token', () => {
            expect(() => verifyRefreshToken('bad-token')).toThrow();
        });

        it('should throw when verifying refresh token with access secret', () => {
            const payload = { sub: 'user-1', role: 'tnv' };
            const accessToken = signAccessToken(payload);
            // Refresh token verification should fail for an access token
            expect(() => verifyRefreshToken(accessToken)).toThrow();
        });
    });

    describe('hashPassword / comparePassword', () => {
        it('should hash a password and compare successfully', async () => {
            const plain = 'MySecureP@ss123';
            const hashed = await hashPassword(plain);

            expect(hashed).not.toBe(plain);
            expect(hashed.startsWith('$2a$') || hashed.startsWith('$2b$')).toBe(true);

            const match = await comparePassword(plain, hashed);
            expect(match).toBe(true);
        });

        it('should return false for wrong password', async () => {
            const hashed = await hashPassword('correct-password');
            const match = await comparePassword('wrong-password', hashed);
            expect(match).toBe(false);
        });

        it('should use cost factor 10 by default', async () => {
            const hashed = await hashPassword('test');
            // bcrypt hash format: $2a$<cost>$...
            expect(hashed).toMatch(/^\$2[ab]\$10\$/);
        });

        it('should respect custom cost factor', async () => {
            const hashed = await hashPassword('test', 4); // low cost for speed
            expect(hashed).toMatch(/^\$2[ab]\$04\$/);
        });
    });

    describe('hashRefreshToken', () => {
        it('should return a 64-char hex string (sha256)', () => {
            const token = 'some-refresh-token-value';
            const hash = hashRefreshToken(token);

            expect(hash).toHaveLength(64);
            expect(hash).toMatch(/^[0-9a-f]{64}$/);
        });

        it('should produce consistent output for same input', () => {
            const token = 'deterministic-token';
            expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
        });

        it('should produce different output for different input', () => {
            const hash1 = hashRefreshToken('token-a');
            const hash2 = hashRefreshToken('token-b');
            expect(hash1).not.toBe(hash2);
        });
    });
});
