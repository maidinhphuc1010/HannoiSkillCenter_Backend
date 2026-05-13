/**
 * Unit tests cho requireAuth middleware.
 * _Requirements: 2.5_
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/HttpError.js';

// Mock verifyAccessToken
vi.mock('../modules/auth/auth.utils.js', () => ({
    verifyAccessToken: vi.fn(),
}));

// Mock User model
vi.mock('../models/User.js', () => ({
    User: {
        findById: vi.fn(),
    },
}));

import { requireAuth } from './auth.js';
import { verifyAccessToken } from '../modules/auth/auth.utils.js';
import { User } from '../models/User.js';

const mockedVerify = vi.mocked(verifyAccessToken);
const mockedUser = vi.mocked(User);

function createMockReq(overrides: Partial<Request> = {}): Request {
    return {
        headers: {},
        ...overrides,
    } as unknown as Request;
}

describe('requireAuth middleware', () => {
    const res = {} as Response;
    let next: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        vi.clearAllMocks();
        next = vi.fn();
    });

    it('should return 401 when Authorization header is missing', async () => {
        const req = createMockReq({ headers: {} });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
        expect(err.message).toBe('Vui lòng đăng nhập');
    });

    it('should return 401 when Authorization header does not start with Bearer', async () => {
        const req = createMockReq({ headers: { authorization: 'Basic abc123' } });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
        expect(err.message).toBe('Vui lòng đăng nhập');
    });

    it('should return 401 when token is empty after Bearer prefix', async () => {
        const req = createMockReq({ headers: { authorization: 'Bearer ' } });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
    });

    it('should return 401 when token verification fails (expired/invalid)', async () => {
        mockedVerify.mockImplementation(() => {
            throw new Error('jwt expired');
        });

        const req = createMockReq({ headers: { authorization: 'Bearer invalid.token.here' } });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
        expect(err.message).toBe('Vui lòng đăng nhập');
    });

    it('should return 401 when user is not found in DB', async () => {
        mockedVerify.mockReturnValue({ sub: 'user123', role: 'admin', iat: 0, exp: 0 });
        (mockedUser.findById as ReturnType<typeof vi.fn>).mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue(null),
            }),
        });

        const req = createMockReq({ headers: { authorization: 'Bearer valid.token' } });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
    });

    it('should return 401 when user is inactive (isActive=false)', async () => {
        mockedVerify.mockReturnValue({ sub: 'user123', role: 'uy_vien', iat: 0, exp: 0 });
        (mockedUser.findById as ReturnType<typeof vi.fn>).mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue({
                    _id: { toString: () => 'user123' },
                    role: 'uy_vien',
                    isActive: false,
                }),
            }),
        });

        const req = createMockReq({ headers: { authorization: 'Bearer valid.token' } });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0]![0] as HttpError;
        expect(err).toBeInstanceOf(HttpError);
        expect(err.status).toBe(401);
        expect(err.code).toBe('AUTH_UNAUTHENTICATED');
    });

    it('should attach req.user and call next() when token and user are valid', async () => {
        mockedVerify.mockReturnValue({ sub: 'user456', role: 'admin', iat: 0, exp: 0 });
        (mockedUser.findById as ReturnType<typeof vi.fn>).mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockResolvedValue({
                    _id: { toString: () => 'user456' },
                    role: 'admin',
                    isActive: true,
                }),
            }),
        });

        const req = createMockReq({ headers: { authorization: 'Bearer valid.token' } });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledWith();
        expect(req.user).toEqual({
            id: 'user456',
            role: 'admin',
            isActive: true,
        });
    });

    it('should call User.findById with decoded.sub', async () => {
        mockedVerify.mockReturnValue({ sub: 'abc789', role: 'tnv', iat: 0, exp: 0 });
        const leanMock = vi.fn().mockResolvedValue({
            _id: { toString: () => 'abc789' },
            role: 'tnv',
            isActive: true,
        });
        const selectMock = vi.fn().mockReturnValue({ lean: leanMock });
        (mockedUser.findById as ReturnType<typeof vi.fn>).mockReturnValue({ select: selectMock });

        const req = createMockReq({ headers: { authorization: 'Bearer some.token' } });

        await (requireAuth as Function)(req, res, next);

        expect(mockedUser.findById).toHaveBeenCalledWith('abc789');
        expect(selectMock).toHaveBeenCalledWith('_id role isActive');
    });

    it('should pass unexpected errors to next()', async () => {
        mockedVerify.mockReturnValue({ sub: 'user1', role: 'admin', iat: 0, exp: 0 });
        (mockedUser.findById as ReturnType<typeof vi.fn>).mockReturnValue({
            select: vi.fn().mockReturnValue({
                lean: vi.fn().mockRejectedValue(new Error('DB connection failed')),
            }),
        });

        const req = createMockReq({ headers: { authorization: 'Bearer valid.token' } });

        await (requireAuth as Function)(req, res, next);

        expect(next).toHaveBeenCalledTimes(1);
        const err = next.mock.calls[0]![0] as Error;
        expect(err.message).toBe('DB connection failed');
    });
});
