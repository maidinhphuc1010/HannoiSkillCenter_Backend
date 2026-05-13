// routes/registration-lock.ts
// Quản lý khóa đăng ký lịch cho ủy viên.
// Admin: tạo/xem/mở khóa sớm
// Ủy viên: xem trạng thái khóa hiện tại

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { RegistrationLock } from '../models/RegistrationLock.js';
import { HttpError } from '../utils/HttpError.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();

const createLockSchema = z.object({
    reason: z.string().min(1, 'Lý do không được để trống'),
    lockedFrom: z.coerce.date(),
    lockedUntil: z.coerce.date(),
}).strip();

// ─── Ủy viên: Kiểm tra trạng thái đăng ký hiện tại ─────────────────────────

router.get(
    '/status',
    requireAuth,
    requireRole('uy_vien', 'admin'),
    async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const now = new Date();

            // Tìm lock đang active: lockedFrom <= now <= lockedUntil VÀ chưa mở sớm
            const activeLock = await RegistrationLock.findOne({
                lockedFrom: { $lte: now },
                lockedUntil: { $gte: now },
                isManuallyUnlocked: false,
            })
                .sort({ createdAt: -1 })
                .lean();

            if (activeLock) {
                const remainingMs = new Date(activeLock.lockedUntil).getTime() - now.getTime();
                const remainingDays = Math.ceil(remainingMs / (1000 * 60 * 60 * 24));
                const remainingHours = Math.ceil(remainingMs / (1000 * 60 * 60));

                res.json({
                    isLocked: true,
                    lock: activeLock,
                    remainingMs,
                    remainingDays,
                    remainingHours,
                    opensAt: activeLock.lockedUntil,
                });
            } else {
                // Kiểm tra lock sắp tới (trong tương lai)
                const upcomingLock = await RegistrationLock.findOne({
                    lockedFrom: { $gt: now },
                    isManuallyUnlocked: false,
                })
                    .sort({ lockedFrom: 1 })
                    .lean();

                res.json({
                    isLocked: false,
                    lock: null,
                    upcomingLock: upcomingLock || null,
                });
            }
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Tạo khóa đăng ký ────────────────────────────────────────────────

router.post(
    '/',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const body = createLockSchema.parse(req.body);

            if (new Date(body.lockedUntil) <= new Date(body.lockedFrom)) {
                throw new HttpError(400, 'VALIDATION_ERROR', 'Ngày kết thúc phải sau ngày bắt đầu');
            }

            const lock = await RegistrationLock.create({
                ...body,
                createdBy: req.user!.id,
            });

            res.status(201).json(lock.toJSON());
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Liệt kê tất cả khóa ────────────────────────────────────────────

router.get(
    '/',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { page, limit } = paginationSchema.parse(req.query);

            const [data, total] = await Promise.all([
                RegistrationLock.find()
                    .populate('createdBy', 'fullName')
                    .populate('unlockedBy', 'fullName')
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                RegistrationLock.countDocuments(),
            ]);

            res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Mở khóa sớm ─────────────────────────────────────────────────────

router.patch(
    '/:id/unlock',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const lock = await RegistrationLock.findById(req.params.id);
            if (!lock) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy khóa');

            if (lock.isManuallyUnlocked) {
                throw new HttpError(409, 'CONFLICT', 'Khóa đã được mở trước đó');
            }

            lock.isManuallyUnlocked = true;
            lock.unlockedBy = req.user!.id as any;
            lock.unlockedAt = new Date();
            await lock.save();

            res.json(lock.toJSON());
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Xóa khóa (chỉ khóa chưa bắt đầu) ──────────────────────────────

router.delete(
    '/:id',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const lock = await RegistrationLock.findById(req.params.id);
            if (!lock) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy khóa');

            const now = new Date();
            if (lock.lockedFrom <= now && lock.lockedUntil >= now && !lock.isManuallyUnlocked) {
                throw new HttpError(409, 'CONFLICT', 'Không thể xóa khóa đang hoạt động. Hãy mở khóa sớm thay vì xóa.');
            }

            await RegistrationLock.findByIdAndDelete(req.params.id);
            res.json({ message: 'Đã xóa khóa' });
        } catch (err) {
            next(err);
        }
    },
);

export { router as registrationLockRouter };
