// utils/HttpError.test.ts
// Unit tests cho HttpError class.
import { describe, it, expect } from 'vitest';
import { HttpError } from './HttpError.js';

describe('utils/HttpError', () => {
    it('should create an instance with status, code, message, and null details', () => {
        const err = new HttpError(404, 'NOT_FOUND', 'Không tìm thấy');

        expect(err).toBeInstanceOf(Error);
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(404);
        expect(err.code).toBe('NOT_FOUND');
        expect(err.message).toBe('Không tìm thấy');
        expect(err.details).toBeNull();
        expect(err.name).toBe('HttpError');
    });

    it('should accept optional details object', () => {
        const details = { field: 'email', reason: 'duplicate' };
        const err = new HttpError(409, 'CONFLICT', 'Trùng lặp', details);

        expect(err.status).toBe(409);
        expect(err.details).toEqual(details);
    });

    it('should have a stack trace', () => {
        const err = new HttpError(500, 'INTERNAL_ERROR', 'Lỗi');
        expect(err.stack).toBeDefined();
        expect(err.stack).toContain('HttpError');
    });
});
