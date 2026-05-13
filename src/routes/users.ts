// routes/users.ts
// Admin CRUD Ủy viên + quản lý TNV
// _Requirements: 3, 4_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { User } from '../models/User.js';
import { Schedule } from '../models/Schedule.js';
import { Participation } from '../models/Participation.js';
import { RefreshToken } from '../models/RefreshToken.js';
import { hashPassword } from '../modules/auth/auth.utils.js';
import { HttpError } from '../utils/HttpError.js';
import { createUyVienSchema, updateUyVienSchema } from '../validators/users.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();

// Tất cả routes yêu cầu auth + admin
router.use(requireAuth, requireRole('admin'));

// ─── Ủy viên CRUD ────────────────────────────────────────────────────────────

// GET /api/v1/users/uy-vien — Liệt kê Ủy viên
router.get('/uy-vien', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = { role: 'uy_vien' };

        if (req.query.chiHoiId) filter.chiHoiId = req.query.chiHoiId;
        if (req.query.doiId) filter.doiId = req.query.doiId;
        if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';
        if (req.query.search) {
            const s = req.query.search as string;
            filter.$or = [
                { fullName: { $regex: s, $options: 'i' } },
                { email: { $regex: s, $options: 'i' } },
            ];
        }

        const [data, total] = await Promise.all([
            User.find(filter)
                .select('-passwordHash')
                .populate('chiHoiId', 'name')
                .populate('doiId', 'name')
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            User.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/users/uy-vien — Tạo Ủy viên
router.post('/uy-vien', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = createUyVienSchema.parse(req.body);

        const existing = await User.findOne({ email: body.email.toLowerCase() });
        if (existing) {
            throw new HttpError(409, 'CONFLICT', 'Email đã được sử dụng');
        }

        const passwordHash = await hashPassword(body.password);
        const user = await User.create({
            email: body.email.toLowerCase(),
            passwordHash,
            fullName: body.fullName,
            role: 'uy_vien',
            isActive: true,
            chiHoiId: body.chiHoiId,
            doiId: body.doiId,
            phone: body.phone,
        });

        res.status(201).json(user.toJSON());
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/users/uy-vien/:id — Chi tiết Ủy viên
router.get('/uy-vien/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = await User.findOne({ _id: req.params.id, role: 'uy_vien' })
            .select('-passwordHash')
            .populate('chiHoiId', 'name')
            .populate('doiId', 'name')
            .lean();

        if (!user) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Ủy viên');
        res.json(user);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/users/uy-vien/:id — Cập nhật Ủy viên
router.patch('/uy-vien/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = updateUyVienSchema.parse(req.body);
        const user = await User.findOneAndUpdate(
            { _id: req.params.id, role: 'uy_vien' },
            { $set: body },
            { new: true, runValidators: true },
        ).select('-passwordHash');

        if (!user) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Ủy viên');
        res.json(user.toJSON());
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/users/uy-vien/:id — Xóa cứng Ủy viên (nếu không có schedule)
router.delete('/uy-vien/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const scheduleCount = await Schedule.countDocuments({ uyVienId: req.params.id });
        if (scheduleCount > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa Ủy viên đang có lịch đào tạo');
        }

        const user = await User.findOneAndDelete({ _id: req.params.id, role: 'uy_vien' });
        if (!user) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Ủy viên');

        res.json({ message: 'Đã xóa Ủy viên' });
    } catch (err) {
        next(err);
    }
});

// ─── TNV Management ──────────────────────────────────────────────────────────

// GET /api/v1/users/tnv — Liệt kê TNV
router.get('/tnv', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = { role: 'tnv' };

        if (req.query.search) {
            const s = req.query.search as string;
            filter.$or = [
                { fullName: { $regex: s, $options: 'i' } },
                { email: { $regex: s, $options: 'i' } },
            ];
        }
        if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';

        const [data, total] = await Promise.all([
            User.find(filter)
                .select('-passwordHash')
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            User.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/users/tnv/:id — Chi tiết TNV + lịch đã đăng ký
router.get('/tnv/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = await User.findOne({ _id: req.params.id, role: 'tnv' })
            .select('-passwordHash')
            .lean();

        if (!user) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy TNV');

        const participations = await Participation.find({ tnvId: req.params.id })
            .populate('scheduleId')
            .lean();

        res.json({ ...user, schedules: participations.map(p => p.scheduleId) });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/users/tnv/:id/deactivate — Vô hiệu hóa TNV
router.patch('/tnv/:id/deactivate', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = await User.findOneAndUpdate(
            { _id: req.params.id, role: 'tnv' },
            { $set: { isActive: false } },
            { new: true },
        ).select('-passwordHash');

        if (!user) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy TNV');

        // Hủy mọi phiên đăng nhập
        await RefreshToken.updateMany(
            { userId: req.params.id, revokedAt: null },
            { $set: { revokedAt: new Date() } },
        );

        res.json(user.toJSON());
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/users/tnv/:id/activate — Kích hoạt lại TNV
router.patch('/tnv/:id/activate', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const user = await User.findOneAndUpdate(
            { _id: req.params.id, role: 'tnv' },
            { $set: { isActive: true } },
            { new: true },
        ).select('-passwordHash');

        if (!user) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy TNV');
        res.json(user.toJSON());
    } catch (err) {
        next(err);
    }
});

export { router as usersRouter };
