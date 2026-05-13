// routes/google-auth.ts
// Đăng nhập/Đăng ký qua Firebase (Google, Facebook, etc.)
// - POST /auth/firebase/login  → đăng nhập (phải có tài khoản sẵn)
// - POST /auth/firebase/register → đăng ký mới bằng Firebase
// _Requirements: 1.3, 1.4_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { signAccessToken, signRefreshToken, hashRefreshToken } from '../modules/auth/auth.utils.js';
import { verifyFirebaseToken } from '../config/firebase.js';
import { HttpError } from '../utils/HttpError.js';
import { env } from '../config/env.js';

const router = Router();

const firebaseTokenSchema = z.object({
    idToken: z.string().min(1, 'Firebase ID token không được để trống'),
}).strip();

/**
 * Helper: verify Firebase token và trả về thông tin cơ bản.
 */
async function decodeFirebaseToken(idToken: string) {
    let decoded;
    try {
        decoded = await verifyFirebaseToken(idToken);
    } catch {
        throw new HttpError(401, 'AUTH_INVALID_TOKEN', 'Firebase token không hợp lệ hoặc đã hết hạn');
    }

    const email = decoded.email;
    const firebaseUid = decoded.uid;
    const fullName = decoded.name || decoded.email || 'Người dùng';

    if (!email) {
        throw new HttpError(400, 'AUTH_NO_EMAIL', 'Không lấy được email từ tài khoản');
    }

    return { email: email.toLowerCase(), firebaseUid, fullName };
}

/**
 * Helper: phát hành tokens và set cookie.
 */
async function issueTokensAndRespond(
    user: any,
    req: Request,
    res: Response,
) {
    const accessToken = signAccessToken({ sub: user._id.toString(), role: user.role });
    const refreshToken = signRefreshToken({ sub: user._id.toString() });

    const tokenHash = hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await RefreshToken.create({
        userId: user._id,
        tokenHash,
        expiresAt,
        userAgent: req.headers['user-agent'],
        ip: req.ip,
    });

    res.cookie('refreshToken', refreshToken, {
        httpOnly: true,
        secure: env.APP_ENV === 'production',
        sameSite: 'strict',
        path: '/api/v1/auth/refresh',
        maxAge: 30 * 24 * 60 * 60 * 1000,
    });

    res.json({
        user: user.toJSON(),
        accessToken,
    });
}

// ─── ĐĂNG KÝ qua Firebase (tạo tài khoản mới) ──────────────────────────────

/**
 * POST /api/v1/auth/firebase/register
 *
 * Frontend đăng nhập Google/Facebook/... bằng Firebase Auth,
 * lấy idToken rồi gửi lên đây để TẠO tài khoản TNV mới.
 * Nếu email đã tồn tại → trả lỗi 409.
 */
router.post('/firebase/register', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { idToken } = firebaseTokenSchema.parse(req.body);
        const { email, firebaseUid, fullName } = await decodeFirebaseToken(idToken);

        // Kiểm tra email đã tồn tại chưa
        const existing = await User.findOne({
            $or: [{ googleId: firebaseUid }, { email }],
        });

        if (existing) {
            throw new HttpError(409, 'CONFLICT', 'Email đã được sử dụng. Vui lòng đăng nhập.');
        }

        // Tạo tài khoản mới với role tnv
        const user = await User.create({
            email,
            fullName,
            role: 'tnv',
            isActive: true,
            googleId: firebaseUid,
        });

        res.status(201);
        await issueTokensAndRespond(user, req, res);
    } catch (err) {
        next(err);
    }
});

// ─── ĐĂNG NHẬP qua Firebase (phải có tài khoản sẵn) ─────────────────────────

/**
 * POST /api/v1/auth/firebase/login
 *
 * Frontend đăng nhập Google/Facebook/... bằng Firebase Auth,
 * lấy idToken rồi gửi lên đây để ĐĂNG NHẬP.
 * Nếu chưa có tài khoản → trả lỗi 404 (yêu cầu đăng ký trước).
 */
router.post('/firebase/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { idToken } = firebaseTokenSchema.parse(req.body);
        const { email, firebaseUid, fullName } = await decodeFirebaseToken(idToken);

        // Tìm user theo firebaseUid hoặc email
        let user = await User.findOne({
            $or: [{ googleId: firebaseUid }, { email }],
        });

        if (!user) {
            throw new HttpError(404, 'USER_NOT_FOUND', 'Tài khoản chưa được đăng ký. Vui lòng đăng ký trước.');
        }

        // Cập nhật googleId nếu chưa có (user đăng ký bằng email trước, giờ link Firebase)
        if (!user.googleId) {
            user.googleId = firebaseUid;
            await user.save();
        }

        // Kiểm tra tài khoản bị vô hiệu hóa
        if (!user.isActive) {
            throw new HttpError(401, 'AUTH_DISABLED', 'Tài khoản đã bị vô hiệu hóa');
        }

        await issueTokensAndRespond(user, req, res);
    } catch (err) {
        next(err);
    }
});

export { router as googleAuthRouter };
