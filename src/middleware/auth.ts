// middleware/auth.ts
// Middleware xác thực JWT — parse Bearer token, verify, load user từ DB.
// _Requirements: 2.5_

import { RequestHandler } from 'express';

import { User } from '../models/User.js';
import { verifyAccessToken } from '../modules/auth/auth.utils.js';
import { HttpError } from '../utils/HttpError.js';

/**
 * Middleware yêu cầu xác thực.
 * 1. Extract token từ header `Authorization: Bearer <token>`
 * 2. Verify token bằng `verifyAccessToken`
 * 3. Load user từ DB (chỉ lấy _id, role, isActive)
 * 4. Nếu user không tồn tại hoặc bị vô hiệu hóa → 401
 * 5. Gắn `req.user = { id, role, isActive }`
 */
export const requireAuth: RequestHandler = async (req, _res, next) => {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
        }

        const token = authHeader.slice(7); // Remove "Bearer " prefix
        if (!token) {
            throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
        }

        let decoded: { sub: string; role: string };
        try {
            decoded = verifyAccessToken(token);
        } catch {
            throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
        }

        // Load minimal user fields from DB to check isActive status
        const user = await User.findById(decoded.sub)
            .select('_id role isActive')
            .lean();

        if (!user || !user.isActive) {
            throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
        }

        req.user = {
            id: user._id.toString(),
            role: user.role,
            isActive: user.isActive,
        };

        next();
    } catch (err) {
        next(err);
    }
};
