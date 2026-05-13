// modules/auth/auth.service.ts
// Business logic cho xác thực: login, register, refresh (rotation), logout.
// _Requirements: 1.2, 1.4, 1.5, 1.6, 1.7, 1.9, 22.5, 22.6_

import { env } from '../../config/env.js';
import { RefreshToken } from '../../models/RefreshToken.js';
import { User } from '../../models/User.js';
import { HttpError } from '../../utils/HttpError.js';
import {
    comparePassword,
    hashPassword,
    hashRefreshToken,
    signAccessToken,
    signRefreshToken,
    verifyRefreshToken,
} from './auth.utils.js';

// ─── Helpers ────────────────────────────────────────────────────────────────────

/**
 * Parse chuỗi duration dạng "30d", "7d", "24h", "60m" thành milliseconds.
 * Hỗ trợ: d (days), h (hours), m (minutes), s (seconds).
 */
function parseDuration(duration: string): number {
    const match = duration.match(/^(\d+)\s*(d|h|m|s)$/i);
    if (!match) {
        // Fallback: 30 days
        return 30 * 24 * 60 * 60 * 1000;
    }
    const value = parseInt(match[1]!, 10);
    const unit = match[2]!.toLowerCase();
    switch (unit) {
        case 'd': return value * 24 * 60 * 60 * 1000;
        case 'h': return value * 60 * 60 * 1000;
        case 'm': return value * 60 * 1000;
        case 's': return value * 1000;
        default: return 30 * 24 * 60 * 60 * 1000;
    }
}

/**
 * Tạo cặp access + refresh token và lưu refresh token hash vào DB.
 */
async function issueTokens(
    userId: string,
    role: string,
    options?: { userAgent?: string; ip?: string },
) {
    const accessToken = signAccessToken({ sub: userId, role });
    const refreshToken = signRefreshToken({ sub: userId });

    const tokenHash = hashRefreshToken(refreshToken);
    const expiresAt = new Date(Date.now() + parseDuration(env.REFRESH_TOKEN_EXPIRES_IN));

    await RefreshToken.create({
        userId,
        tokenHash,
        expiresAt,
        userAgent: options?.userAgent,
        ip: options?.ip,
    });

    return { accessToken, refreshToken };
}

// ─── Service Functions ──────────────────────────────────────────────────────────

/**
 * Đăng nhập bằng email + password.
 * - Kiểm tra user tồn tại và isActive
 * - So sánh password bằng bcrypt
 * - Ký access + refresh token, lưu refresh hash vào DB
 */
export async function login(
    email: string,
    password: string,
    userAgent?: string,
    ip?: string,
) {
    const user = await User.findOne({ email: email.toLowerCase() });

    if (!user || !user.isActive) {
        throw new HttpError(401, 'AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    }

    if (!user.passwordHash) {
        // User chỉ có Google OAuth, không có password
        throw new HttpError(401, 'AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    }

    const isMatch = await comparePassword(password, user.passwordHash);
    if (!isMatch) {
        throw new HttpError(401, 'AUTH_INVALID_CREDENTIALS', 'Email hoặc mật khẩu không đúng');
    }

    const { accessToken, refreshToken } = await issueTokens(
        user._id.toString(),
        user.role,
        { userAgent, ip },
    );

    return { user: user.toJSON(), accessToken, refreshToken };
}

/**
 * Đăng ký tài khoản mới (luôn role='tnv').
 * - Kiểm tra email trùng → 409
 * - Hash password, tạo user
 * - Ký tokens
 */
export async function register(
    data: { email: string; password: string; fullName: string },
    userAgent?: string,
    ip?: string,
) {
    const existingUser = await User.findOne({ email: data.email.toLowerCase() });
    if (existingUser) {
        throw new HttpError(409, 'CONFLICT', 'Email đã được sử dụng');
    }

    const passwordHash = await hashPassword(data.password);

    const user = await User.create({
        email: data.email.toLowerCase(),
        passwordHash,
        fullName: data.fullName,
        role: 'tnv',
        isActive: true,
    });

    const { accessToken, refreshToken } = await issueTokens(
        user._id.toString(),
        user.role,
        { userAgent, ip },
    );

    return { user: user.toJSON(), accessToken, refreshToken };
}

/**
 * Refresh token rotation.
 * - Hash incoming token, tìm trong DB (chưa bị revoke)
 * - Kiểm tra hết hạn
 * - Revoke token cũ, tạo token mới (replacedBy trỏ về token cũ)
 */
export async function refresh(
    refreshTokenStr: string,
    userAgent?: string,
    ip?: string,
) {
    // Verify JWT signature trước
    let payload: { sub: string };
    try {
        payload = verifyRefreshToken(refreshTokenStr);
    } catch {
        throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
    }

    const tokenHash = hashRefreshToken(refreshTokenStr);

    const existingToken = await RefreshToken.findOne({
        tokenHash,
        revokedAt: null,
    });

    if (!existingToken) {
        throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
    }

    // Kiểm tra hết hạn
    if (existingToken.expiresAt < new Date()) {
        throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
    }

    // Revoke token cũ
    existingToken.revokedAt = new Date();
    await existingToken.save();

    // Lấy user để sign token mới với role hiện tại
    const user = await User.findById(payload.sub);
    if (!user || !user.isActive) {
        throw new HttpError(401, 'AUTH_UNAUTHENTICATED', 'Vui lòng đăng nhập');
    }

    // Issue token mới
    const accessToken = signAccessToken({ sub: user._id.toString(), role: user.role });
    const newRefreshToken = signRefreshToken({ sub: user._id.toString() });

    const newTokenHash = hashRefreshToken(newRefreshToken);
    const expiresAt = new Date(Date.now() + parseDuration(env.REFRESH_TOKEN_EXPIRES_IN));

    await RefreshToken.create({
        userId: user._id,
        tokenHash: newTokenHash,
        expiresAt,
        replacedBy: existingToken._id,
        userAgent,
        ip,
    });

    return { accessToken, refreshToken: newRefreshToken };
}

/**
 * Logout — revoke refresh token (idempotent).
 * Không ném lỗi nếu token không tìm thấy.
 */
export async function logout(refreshTokenStr: string): Promise<void> {
    const tokenHash = hashRefreshToken(refreshTokenStr);

    await RefreshToken.updateOne(
        { tokenHash, revokedAt: null },
        { $set: { revokedAt: new Date() } },
    );
}
