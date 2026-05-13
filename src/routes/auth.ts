// routes/auth.ts
// Auth endpoints: login, register, refresh, logout, forgot-password, reset-password.
// _Requirements: 1.2, 1.4, 1.5, 1.6, 1.7_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import crypto from 'node:crypto';
import { z } from 'zod';
import { loginSchema, registerSchema } from '../validators/auth.js';
import * as authService from '../modules/auth/auth.service.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { PasswordReset } from '../models/PasswordReset.js';
import { hashPassword, hashRefreshToken } from '../modules/auth/auth.utils.js';
import { HttpError } from '../utils/HttpError.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();

// Cookie options cho refresh token
function refreshCookieOptions() {
    return {
        httpOnly: true,
        secure: env.APP_ENV === 'production',
        sameSite: 'strict' as const,
        path: '/api/v1/auth/refresh',
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days
    };
}

// POST /api/v1/auth/login
router.post('/login', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email, password } = loginSchema.parse(req.body);
        const result = await authService.login(
            email,
            password,
            req.headers['user-agent'],
            req.ip,
        );

        res.cookie('refreshToken', result.refreshToken, refreshCookieOptions());

        res.json({
            user: result.user,
            accessToken: result.accessToken,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/register
router.post('/register', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const data = registerSchema.parse(req.body);
        const result = await authService.register(
            data,
            req.headers['user-agent'],
            req.ip,
        );

        res.cookie('refreshToken', result.refreshToken, refreshCookieOptions());

        res.status(201).json({
            user: result.user,
            accessToken: result.accessToken,
        });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/refresh
router.post('/refresh', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.cookies?.refreshToken || req.body?.refreshToken;
        if (!token) {
            return res.status(401).json({
                message: 'Vui lòng đăng nhập',
                code: 'AUTH_UNAUTHENTICATED',
                details: null,
            });
        }

        const result = await authService.refresh(
            token,
            req.headers['user-agent'],
            req.ip,
        );

        res.cookie('refreshToken', result.refreshToken, refreshCookieOptions());

        res.json({ accessToken: result.accessToken });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/logout
router.post('/logout', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const token = req.cookies?.refreshToken || req.body?.refreshToken;
        if (token) {
            await authService.logout(token);
        }

        res.clearCookie('refreshToken', { path: '/api/v1/auth/refresh' });

        res.json({ message: 'Đã đăng xuất' });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/forgot-password
router.post('/forgot-password', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { email } = z.object({ email: z.string().email() }).parse(req.body);

        const user = await User.findOne({ email: email.toLowerCase() });

        // Luôn trả thành công để không lộ email tồn tại
        if (!user) {
            return res.json({ message: 'Nếu email tồn tại, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu' });
        }

        // Tạo token reset
        const resetToken = crypto.randomBytes(32).toString('hex');
        const tokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 giờ

        await PasswordReset.create({
            userId: user._id,
            tokenHash,
            expiresAt,
        });

        // Trong production sẽ gửi email, ở đây trả token cho dev
        const resetUrl = `${env.FRONTEND_URL}/reset-password?token=${resetToken}&email=${email}`;

        // TODO: Gửi email thực tế khi có MAIL config
        // Tạm thời trả resetUrl cho development
        if (env.APP_ENV === 'development') {
            return res.json({
                message: 'Nếu email tồn tại, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu',
                resetUrl, // Chỉ hiện trong development
                resetToken, // Chỉ hiện trong development
            });
        }

        res.json({ message: 'Nếu email tồn tại, bạn sẽ nhận được hướng dẫn đặt lại mật khẩu' });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/reset-password
router.post('/reset-password', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { token, password } = z.object({
            token: z.string().min(1),
            password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự'),
        }).parse(req.body);

        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

        const resetRecord = await PasswordReset.findOne({
            tokenHash,
            usedAt: null,
            expiresAt: { $gt: new Date() },
        });

        if (!resetRecord) {
            throw new HttpError(400, 'INVALID_TOKEN', 'Token không hợp lệ hoặc đã hết hạn');
        }

        const user = await User.findById(resetRecord.userId);
        if (!user) {
            throw new HttpError(400, 'INVALID_TOKEN', 'Token không hợp lệ');
        }

        // Cập nhật mật khẩu
        user.passwordHash = await hashPassword(password);
        await user.save();

        // Đánh dấu token đã sử dụng
        resetRecord.usedAt = new Date();
        await resetRecord.save();

        res.json({ message: 'Đặt lại mật khẩu thành công' });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/auth/change-password (yêu cầu đăng nhập)
router.post('/change-password', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { currentPassword, newPassword } = z.object({
            currentPassword: z.string().min(1),
            newPassword: z.string().min(8, 'Mật khẩu mới phải có ít nhất 8 ký tự'),
        }).parse(req.body);

        const user = await User.findById(req.user!.id);
        if (!user || !user.passwordHash) {
            throw new HttpError(400, 'INVALID_REQUEST', 'Không thể đổi mật khẩu');
        }

        const { comparePassword } = await import('../modules/auth/auth.utils.js');
        const isMatch = await comparePassword(currentPassword, user.passwordHash);
        if (!isMatch) {
            throw new HttpError(401, 'AUTH_INVALID_CREDENTIALS', 'Mật khẩu hiện tại không đúng');
        }

        user.passwordHash = await hashPassword(newPassword);
        await user.save();

        res.json({ message: 'Đổi mật khẩu thành công' });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/auth/me — Lấy thông tin user hiện tại
router.get('/me', requireAuth, async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = await User.findById(req.user!.id)
            .select('-passwordHash')
            .populate('chiHoiId', 'name')
            .populate('doiId', 'name')
            .lean();

        if (!user) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy người dùng');
        res.json(user);
    } catch (err) {
        next(err);
    }
});

export { router as authRouter };
