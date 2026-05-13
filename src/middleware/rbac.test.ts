/**
 * Unit tests cho RBAC middleware: requireRole và requireOwnership.
 * _Requirements: 2.1, 2.2, 2.3, 10.4, 11.8_
 */
import { describe, it, expect, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/HttpError.js';
import { requireRole, requireOwnership } from './rbac.js';

/** Helper tạo mock req/res/next */
function createMockReq(overrides: Partial<Request> = {}): Request {
    return {
        params: {},
        user: undefined,
        resource: undefined,
        ...overrides,
    } as unknown as Request;
}

describe('requireRole middleware', () => {
    const res = {} as Response;

    it('calls next() without error when user role is in allowed roles', () => {
        const middleware = requireRole('admin', 'uy_vien');
        const req = createMockReq({ user: { id: '1', role: 'admin', isActive: true } } as Partial<Request>);
        const next = vi.fn() as unknown as NextFunction;

        middleware(req, res, next);

        expect(next).toHaveBeenCalledWith();
    });

    it('calls next() without error for single allowed role', () => {
        const middleware = requireRole('tnv');
        const req = createMockReq({ user: { id: '2', role: 'tnv', isActive: true } } as Partial<Request>);
        const next = vi.fn() as unknown as NextFunction;

        middleware(req, res, next);

        expect(next).toHaveBeenCalledWith();
    });

    it('calls next with HttpError 403 when user role is not in allowed roles', () => {
        const middleware = requireRole('admin');
        const req = createMockReq({ user: { id: '3', role: 'tnv', isActive: true } } as Partial<Request>);
        const next = vi.fn() as unknown as NextFunction;

        middleware(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(403);
        expect(err.code).toBe('AUTH_FORBIDDEN');
        expect(err.message).toBe('Bạn không có quyền truy cập');
    });

    it('calls next with HttpError 401 when req.user is undefined', () => {
        const middleware = requireRole('admin');
        const req = createMockReq();
        const next = vi.fn() as unknown as NextFunction;

        middleware(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
    });

    it('allows uy_vien when uy_vien is in the roles list', () => {
        const middleware = requireRole('admin', 'uy_vien');
        const req = createMockReq({ user: { id: '4', role: 'uy_vien', isActive: true } } as Partial<Request>);
        const next = vi.fn() as unknown as NextFunction;

        middleware(req, res, next);

        expect(next).toHaveBeenCalledWith();
    });
});

describe('requireOwnership middleware', () => {
    interface MockDoc {
        _id: string;
        uyVienId: string;
        title: string;
    }

    const sampleDoc: MockDoc = {
        _id: 'doc1',
        uyVienId: 'user1',
        title: 'Test Schedule',
    };

    const loaderFound = async (_id: string): Promise<MockDoc | null> => sampleDoc;
    const loaderNotFound = async (_id: string): Promise<MockDoc | null> => null;

    it('should return 404 NOT_FOUND when loader returns null', async () => {
        const req = createMockReq({
            user: { id: 'user1', role: 'uy_vien', isActive: true },
            params: { id: 'nonexistent' },
        } as Partial<Request>);
        const res = {} as Response;
        const next = vi.fn() as unknown as NextFunction;

        await requireOwnership(loaderNotFound, 'uyVienId')(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(404);
        expect(err.code).toBe('NOT_FOUND');
        expect(err.message).toBe('Không tìm thấy tài nguyên');
    });

    it('should bypass ownership check for admin and attach req.resource', async () => {
        const req = createMockReq({
            user: { id: 'admin1', role: 'admin', isActive: true },
            params: { id: 'doc1' },
        } as Partial<Request>);
        const res = {} as Response;
        const next = vi.fn() as unknown as NextFunction;

        await requireOwnership(loaderFound, 'uyVienId')(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.resource).toBe(sampleDoc);
    });

    it('should allow access when user is the owner and attach req.resource', async () => {
        const req = createMockReq({
            user: { id: 'user1', role: 'uy_vien', isActive: true },
            params: { id: 'doc1' },
        } as Partial<Request>);
        const res = {} as Response;
        const next = vi.fn() as unknown as NextFunction;

        await requireOwnership(loaderFound, 'uyVienId')(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.resource).toBe(sampleDoc);
    });

    it('should return 403 when user is not the owner', async () => {
        const req = createMockReq({
            user: { id: 'other-user', role: 'uy_vien', isActive: true },
            params: { id: 'doc1' },
        } as Partial<Request>);
        const res = {} as Response;
        const next = vi.fn() as unknown as NextFunction;

        await requireOwnership(loaderFound, 'uyVienId')(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(403);
        expect(err.code).toBe('AUTH_FORBIDDEN');
        expect(err.message).toBe('Bạn không có quyền truy cập');
    });

    it('should return 401 when user is not authenticated', async () => {
        const req = createMockReq({
            params: { id: 'doc1' },
        } as Partial<Request>);
        const res = {} as Response;
        const next = vi.fn() as unknown as NextFunction;

        await requireOwnership(loaderFound, 'uyVienId')(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
    });

    it('should pass loader errors to next()', async () => {
        const loaderError = async (_id: string): Promise<MockDoc | null> => {
            throw new Error('DB connection failed');
        };

        const req = createMockReq({
            user: { id: 'user1', role: 'uy_vien', isActive: true },
            params: { id: 'doc1' },
        } as Partial<Request>);
        const res = {} as Response;
        const next = vi.fn() as unknown as NextFunction;

        await requireOwnership(loaderError, 'uyVienId')(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = (next as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0] as Error;
        expect(err.message).toBe('DB connection failed');
    });

    it('should compare ownerField using String() for ObjectId compatibility', async () => {
        // Simulate Mongoose ObjectId that has toString()
        const objectIdLike = { toString: () => 'user1' };
        const docWithObjectId: MockDoc = {
            _id: 'doc1',
            uyVienId: objectIdLike as unknown as string,
            title: 'Test',
        };
        const loaderObjectId = async (_id: string): Promise<MockDoc | null> => docWithObjectId;

        const req = createMockReq({
            user: { id: 'user1', role: 'uy_vien', isActive: true },
            params: { id: 'doc1' },
        } as Partial<Request>);
        const res = {} as Response;
        const next = vi.fn() as unknown as NextFunction;

        await requireOwnership(loaderObjectId, 'uyVienId')(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.resource).toBe(docWithObjectId);
    });
});
