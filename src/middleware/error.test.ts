/**
 * Unit tests cho middleware xử lý lỗi tập trung.
 * Kiểm tra shape { message, code, details } cho các loại lỗi.
 * _Requirements: 19.2_
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { ZodError, z } from 'zod';
import { HttpError } from '../utils/HttpError.js';
import { errorHandler } from './error.js';

/** Helper tạo mock req/res/next */
function createMocks(envOverrides: Record<string, string> = {}) {
    const req = {
        method: 'GET',
        path: '/test',
        id: 'test-request-id',
    } as unknown as Request;

    const resBody: { status?: number; json?: unknown } = {};
    const res = {
        status(code: number) {
            resBody.status = code;
            return this;
        },
        json(body: unknown) {
            resBody.json = body;
            return this;
        },
    } as unknown as Response;

    const next: NextFunction = vi.fn();

    return { req, res, next, resBody };
}

describe('middleware/error.ts — errorHandler', () => {
    const originalAppEnv = process.env.APP_ENV;

    afterEach(() => {
        process.env.APP_ENV = originalAppEnv;
    });

    describe('HttpError', () => {
        it('should produce correct response shape { message, code, details }', () => {
            process.env.APP_ENV = 'production';
            const { req, res, next, resBody } = createMocks();
            const err = new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');

            errorHandler(err, req, res, next);

            expect(resBody.status).toBe(403);
            const body = resBody.json as Record<string, unknown>;
            expect(body).toHaveProperty('message', 'Bạn không có quyền truy cập');
            expect(body).toHaveProperty('code', 'AUTH_FORBIDDEN');
            expect(body).toHaveProperty('details', null);
        });

        it('should include details when provided', () => {
            process.env.APP_ENV = 'production';
            const { req, res, next, resBody } = createMocks();
            const err = new HttpError(409, 'CONFLICT', 'Xung đột', { field: 'email' });

            errorHandler(err, req, res, next);

            expect(resBody.status).toBe(409);
            const body = resBody.json as Record<string, unknown>;
            expect(body).toHaveProperty('message', 'Xung đột');
            expect(body).toHaveProperty('code', 'CONFLICT');
            expect(body).toHaveProperty('details');
            expect((body.details as Record<string, unknown>).field).toBe('email');
        });
    });

    describe('ZodError', () => {
        it('should map ZodError to 400 VALIDATION_ERROR with flattened details', () => {
            process.env.APP_ENV = 'production';
            const { req, res, next, resBody } = createMocks();

            const schema = z.object({
                email: z.string().email(),
                name: z.string().min(1),
            });

            let zodError: ZodError;
            try {
                schema.parse({ email: 'invalid', name: '' });
            } catch (e) {
                zodError = e as ZodError;
            }

            errorHandler(zodError!, req, res, next);

            expect(resBody.status).toBe(400);
            const body = resBody.json as Record<string, unknown>;
            expect(body).toHaveProperty('code', 'VALIDATION_ERROR');
            expect(body).toHaveProperty('message', 'Dữ liệu không hợp lệ');
            expect(body.details).not.toBeNull();
            // Flattened ZodError has fieldErrors
            const details = body.details as Record<string, unknown>;
            expect(details).toHaveProperty('fieldErrors');
        });
    });

    describe('Multer LIMIT_FILE_SIZE', () => {
        it('should map Multer LIMIT_FILE_SIZE to 413 UPLOAD_TOO_LARGE', () => {
            process.env.APP_ENV = 'production';
            const { req, res, next, resBody } = createMocks();

            // Multer emits an error object with code property
            const err = Object.assign(new Error('File too large'), {
                code: 'LIMIT_FILE_SIZE',
                field: 'file',
            });

            errorHandler(err as unknown as Error, req, res, next);

            expect(resBody.status).toBe(413);
            const body = resBody.json as Record<string, unknown>;
            expect(body).toHaveProperty('code', 'UPLOAD_TOO_LARGE');
            expect(body).toHaveProperty('message', 'Tệp vượt quá kích thước cho phép');
            expect(body).toHaveProperty('details', null);
        });
    });

    describe('CastError (Mongoose)', () => {
        it('should map CastError to 400 INVALID_ID', () => {
            process.env.APP_ENV = 'production';
            const { req, res, next, resBody } = createMocks();

            const err = Object.assign(new Error('Cast to ObjectId failed'), {
                name: 'CastError',
                kind: 'ObjectId',
                path: '_id',
            });

            errorHandler(err as unknown as Error, req, res, next);

            expect(resBody.status).toBe(400);
            const body = resBody.json as Record<string, unknown>;
            expect(body).toHaveProperty('code', 'INVALID_ID');
            expect(body).toHaveProperty('message', 'ID không hợp lệ');
            expect(body.details).toEqual({ path: '_id' });
        });
    });

    describe('Unknown error', () => {
        it('should map unknown error to 500 INTERNAL_ERROR', () => {
            process.env.APP_ENV = 'production';
            const { req, res, next, resBody } = createMocks();

            const err = new Error('Something unexpected');

            errorHandler(err, req, res, next);

            expect(resBody.status).toBe(500);
            const body = resBody.json as Record<string, unknown>;
            expect(body).toHaveProperty('code', 'INTERNAL_ERROR');
            expect(body).toHaveProperty('message', 'Lỗi hệ thống');
            expect(body).toHaveProperty('details', null);
        });
    });

    describe('Stack trace visibility', () => {
        it('should NOT include stack when APP_ENV !== development', () => {
            process.env.APP_ENV = 'production';
            const { req, res, next, resBody } = createMocks();

            const err = new HttpError(500, 'INTERNAL_ERROR', 'Lỗi');

            errorHandler(err, req, res, next);

            const body = resBody.json as Record<string, unknown>;
            expect(body).not.toHaveProperty('stack');
        });

        it('should NOT include stack when APP_ENV is test', () => {
            process.env.APP_ENV = 'test';
            const { req, res, next, resBody } = createMocks();

            const err = new HttpError(500, 'INTERNAL_ERROR', 'Lỗi');

            errorHandler(err, req, res, next);

            const body = resBody.json as Record<string, unknown>;
            expect(body).not.toHaveProperty('stack');
        });

        it('should include stack when APP_ENV === development', () => {
            process.env.APP_ENV = 'development';
            const { req, res, next, resBody } = createMocks();

            const err = new HttpError(500, 'INTERNAL_ERROR', 'Lỗi');

            errorHandler(err, req, res, next);

            const body = resBody.json as Record<string, unknown>;
            expect(body).toHaveProperty('stack');
            expect(typeof body.stack).toBe('string');
        });
    });

    describe('Response shape consistency', () => {
        it('every error type should always have message, code, and details keys', () => {
            process.env.APP_ENV = 'production';

            const errors = [
                new HttpError(404, 'NOT_FOUND', 'Không tìm thấy'),
                (() => {
                    try { z.string().email().parse('bad'); } catch (e) { return e; }
                })() as ZodError,
                Object.assign(new Error('File too large'), { code: 'LIMIT_FILE_SIZE' }),
                Object.assign(new Error('Cast failed'), { name: 'CastError', kind: 'ObjectId', path: 'id' }),
                new Error('Random error'),
            ];

            for (const err of errors) {
                const { req, res, next, resBody } = createMocks();
                errorHandler(err as Error, req, res, next);

                const body = resBody.json as Record<string, unknown>;
                expect(body).toHaveProperty('message');
                expect(body).toHaveProperty('code');
                expect(body).toHaveProperty('details');
                expect(typeof body.message).toBe('string');
                expect(typeof body.code).toBe('string');
            }
        });
    });
});
