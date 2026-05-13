// modules/auth/auth.utils.ts
// Tiện ích JWT (sign/verify) + bcrypt (hash/compare) + sha256 hash cho refresh token.
// _Requirements: 1.2, 1.8, 22.5_

import crypto from 'node:crypto';

import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

import { env } from '../../config/env.js';

// ─── JWT ────────────────────────────────────────────────────────────────────────

export interface AccessTokenPayload {
    sub: string;
    role: string;
}

export interface RefreshTokenPayload {
    sub: string;
}

/**
 * Ký access token JWT với `JWT_SECRET` và thời hạn `JWT_EXPIRES_IN`.
 */
export function signAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(payload, env.JWT_SECRET, {
        expiresIn: env.JWT_EXPIRES_IN as string,
    } as jwt.SignOptions);
}

/**
 * Ký refresh token JWT với `REFRESH_TOKEN_SECRET` và thời hạn `REFRESH_TOKEN_EXPIRES_IN`.
 */
export function signRefreshToken(payload: RefreshTokenPayload): string {
    return jwt.sign(payload, env.REFRESH_TOKEN_SECRET, {
        expiresIn: env.REFRESH_TOKEN_EXPIRES_IN as string,
    } as jwt.SignOptions);
}

/**
 * Xác thực access token. Trả về payload đã decode hoặc ném lỗi nếu token không hợp lệ.
 */
export function verifyAccessToken(token: string): AccessTokenPayload & jwt.JwtPayload {
    return jwt.verify(token, env.JWT_SECRET) as AccessTokenPayload & jwt.JwtPayload;
}

/**
 * Xác thực refresh token. Trả về payload đã decode hoặc ném lỗi nếu token không hợp lệ.
 */
export function verifyRefreshToken(token: string): RefreshTokenPayload & jwt.JwtPayload {
    return jwt.verify(token, env.REFRESH_TOKEN_SECRET) as RefreshTokenPayload & jwt.JwtPayload;
}

// ─── Bcrypt ─────────────────────────────────────────────────────────────────────

/**
 * Băm mật khẩu bằng bcrypt với cost factor mặc định 10.
 */
export async function hashPassword(plain: string, cost = 10): Promise<string> {
    return bcrypt.hash(plain, cost);
}

/**
 * So sánh mật khẩu thuần với hash bcrypt.
 */
export async function comparePassword(plain: string, hash: string): Promise<boolean> {
    return bcrypt.compare(plain, hash);
}

// ─── SHA-256 hash cho refresh token ─────────────────────────────────────────────

/**
 * Băm refresh token bằng SHA-256, trả về chuỗi hex.
 * Dùng để lưu token đã băm trong DB thay vì plaintext.
 */
export function hashRefreshToken(token: string): string {
    return crypto.createHash('sha256').update(token).digest('hex');
}
