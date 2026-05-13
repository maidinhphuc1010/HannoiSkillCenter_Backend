import { describe, it, expect } from 'vitest';
import type { Request } from 'express';
import { scopeToUser } from './scopeToUser.js';

function makeReq(
    role: 'admin' | 'uy_vien' | 'tnv',
    id: string,
    queryParams: Record<string, string> = {},
): Request {
    return {
        user: { id, role, isActive: true },
        query: queryParams,
    } as unknown as Request;
}

describe('scopeToUser', () => {
    it('should set tnvId for TNV users', () => {
        const req = makeReq('tnv', 'tnv-123');
        const query: Record<string, unknown> = { status: 'scheduled' };

        const result = scopeToUser(query, req);

        expect(result.tnvId).toBe('tnv-123');
        expect(result.status).toBe('scheduled');
    });

    it('should set uyVienId for uy_vien when mine=true', () => {
        const req = makeReq('uy_vien', 'uv-456', { mine: 'true' });
        const query: Record<string, unknown> = { status: 'scheduled' };

        const result = scopeToUser(query, req);

        expect(result.uyVienId).toBe('uv-456');
        expect(result.status).toBe('scheduled');
    });

    it('should NOT set uyVienId for uy_vien when mine is not true', () => {
        const req = makeReq('uy_vien', 'uv-456', {});
        const query: Record<string, unknown> = { status: 'scheduled' };

        const result = scopeToUser(query, req);

        expect(result.uyVienId).toBeUndefined();
    });

    it('should NOT set uyVienId for uy_vien when mine=false', () => {
        const req = makeReq('uy_vien', 'uv-456', { mine: 'false' });
        const query: Record<string, unknown> = {};

        const result = scopeToUser(query, req);

        expect(result.uyVienId).toBeUndefined();
    });

    it('should NOT modify query for admin', () => {
        const req = makeReq('admin', 'admin-789');
        const query: Record<string, unknown> = { status: 'scheduled' };

        const result = scopeToUser(query, req);

        expect(result).toEqual({ status: 'scheduled' });
        expect(result.tnvId).toBeUndefined();
        expect(result.uyVienId).toBeUndefined();
    });

    it('should return query unchanged when req.user is undefined', () => {
        const req = { query: {} } as unknown as Request;
        const query: Record<string, unknown> = { foo: 'bar' };

        const result = scopeToUser(query, req);

        expect(result).toEqual({ foo: 'bar' });
    });

    it('should mutate and return the same query object', () => {
        const req = makeReq('tnv', 'tnv-001');
        const query: Record<string, unknown> = {};

        const result = scopeToUser(query, req);

        expect(result).toBe(query);
        expect(query.tnvId).toBe('tnv-001');
    });
});
