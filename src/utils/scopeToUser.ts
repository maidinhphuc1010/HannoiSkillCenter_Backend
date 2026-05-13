import type { Request } from 'express';

/**
 * Tự động lọc query theo vai trò người dùng đang đăng nhập.
 *
 * - TNV: ép `tnvId = req.user.id` (chỉ thấy bản ghi của mình)
 * - Uy_Vien khi `mine=true`: ép `uyVienId = req.user.id`
 * - Admin: không thay đổi (thấy tất cả)
 *
 * _Requirements: 2.4, 9.4, 16.5_
 */
export function scopeToUser(
    query: Record<string, unknown>,
    req: Request,
): Record<string, unknown> {
    const user = req.user;
    if (!user) return query;

    if (user.role === 'tnv') {
        query.tnvId = user.id;
    } else if (user.role === 'uy_vien' && req.query.mine === 'true') {
        query.uyVienId = user.id;
    }
    // Admin: no modification — sees all

    return query;
}
