// Tests for requestId middleware
import { describe, it, expect, vi } from 'vitest';
import { requestId } from './requestId.js';
import type { Request, Response, NextFunction } from 'express';

function createMocks(headers: Record<string, string | undefined> = {}) {
    const req = { headers, id: '' } as unknown as Request;
    const setHeader = vi.fn();
    const res = { setHeader } as unknown as Response;
    const next = vi.fn() as unknown as NextFunction;

    return { req, res, next, setHeader };
}

describe('requestId middleware', () => {
    it('should generate a UUID when no x-request-id header is present', () => {
        const { req, res, next, setHeader } = createMocks();

        requestId(req, res, next);

        expect(req.id).toBeDefined();
        expect(req.id).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
        );
        expect(setHeader).toHaveBeenCalledWith('x-request-id', req.id);
        expect(next).toHaveBeenCalled();
    });

    it('should use the incoming x-request-id header when provided', () => {
        const customId = 'my-custom-request-id-123';
        const { req, res, next, setHeader } = createMocks({ 'x-request-id': customId });

        requestId(req, res, next);

        expect(req.id).toBe(customId);
        expect(setHeader).toHaveBeenCalledWith('x-request-id', customId);
        expect(next).toHaveBeenCalled();
    });

    it('should generate a UUID when x-request-id header is empty string', () => {
        const { req, res, next } = createMocks({ 'x-request-id': '' });

        requestId(req, res, next);

        expect(req.id).toMatch(
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/,
        );
        expect(next).toHaveBeenCalled();
    });

    it('should always call next()', () => {
        const { req, res, next } = createMocks();

        requestId(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
    });
});
