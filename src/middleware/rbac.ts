/**
 * RBAC middleware: requireRole và requireOwnership.
 * - requireRole: kiểm tra vai trò người dùng.
 * - requireOwnership: load resource, admin bypass, kiểm tra quyền sở hữu.
 * _Requirements: 2.1, 2.2, 2.3, 10.4, 11.8_
 */
import type { Request, Response, NextFunction } from 'express';
import { HttpError } from '../utils/HttpError.js';

type Role = 'admin' | 'uy_vien' | 'tnv';

/**
 * Middleware kiểm tra vai trò người dùng.
 * Trả 403 AUTH_FORBIDDEN nếu vai trò không nằm trong danh sách cho phép.
 * _Requirements: 2.1, 2.2_
 */
export const requireRole = (...roles: Role[]) =>
    (req: Request, _res: Response, next: NextFunction): void => {
        const user = req.user;
        if (!user) {
            next(new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập'));
            return;
        }
        if (!roles.includes(user.role)) {
            next(new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập'));
            return;
        }
        next();
    };

/**
 * Middleware kiểm tra quyền sở hữu tài nguyên.
 *
 * 1. Load document bằng `loader(req.params.id)`.
 * 2. Nếu không tìm thấy → 404 NOT_FOUND.
 * 3. Nếu user là admin → bypass, gắn req.resource, gọi next().
 * 4. Nếu String(doc[ownerField]) !== req.user.id → 403 AUTH_FORBIDDEN.
 * 5. Gắn req.resource = doc và gọi next().
 *
 * _Requirements: 2.3, 10.4, 11.8_
 */
export const requireOwnership = <T>(
    loader: (id: string) => Promise<T | null>,
    ownerField: keyof T,
) =>
    async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
        try {
            const user = req.user;
            if (!user) {
                next(new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập'));
                return;
            }

            const doc = await loader(req.params.id!);

            if (!doc) {
                next(new HttpError(404, 'NOT_FOUND', 'Không tìm thấy tài nguyên'));
                return;
            }

            // Admin bypass — không cần kiểm tra ownership
            if (user.role === 'admin') {
                req.resource = doc;
                next();
                return;
            }

            // So sánh owner field với user id
            if (String(doc[ownerField]) !== user.id) {
                next(new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập'));
                return;
            }

            req.resource = doc;
            next();
        } catch (err) {
            next(err);
        }
    };
