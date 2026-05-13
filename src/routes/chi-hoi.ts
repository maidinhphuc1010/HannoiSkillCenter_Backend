// routes/chi-hoi.ts
// Admin CRUD Chi hội
// _Requirements: 5.3_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { ChiHoi } from '../models/ChiHoi.js';
import { Doi } from '../models/Doi.js';
import { Schedule } from '../models/Schedule.js';
import { HttpError } from '../utils/HttpError.js';
import { createChiHoiSchema, updateChiHoiSchema } from '../validators/catalog.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// GET /api/v1/chi-hoi
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = {};

        if (req.query.search) {
            filter.name = { $regex: req.query.search as string, $options: 'i' };
        }

        const [data, total] = await Promise.all([
            ChiHoi.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            ChiHoi.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/chi-hoi
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = createChiHoiSchema.parse(req.body);
        const chiHoi = await ChiHoi.create(body);
        res.status(201).json(chiHoi.toJSON());
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/chi-hoi/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const chiHoi = await ChiHoi.findById(req.params.id).lean();
        if (!chiHoi) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Chi hội');
        res.json(chiHoi);
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/chi-hoi/:id/doi — Liệt kê Đội trực thuộc Chi hội
router.get('/:id/doi', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const chiHoi = await ChiHoi.findById(req.params.id).lean();
        if (!chiHoi) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Chi hội');

        const { page, limit } = paginationSchema.parse(req.query);
        const filter = { chiHoiId: req.params.id };

        const [data, total] = await Promise.all([
            Doi.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Doi.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/chi-hoi/:id
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = updateChiHoiSchema.parse(req.body);
        const chiHoi = await ChiHoi.findByIdAndUpdate(req.params.id, { $set: body }, { new: true, runValidators: true });
        if (!chiHoi) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Chi hội');
        res.json(chiHoi.toJSON());
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/chi-hoi/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Kiểm tra tham chiếu từ Đội và Schedule
        const [doiCount, scheduleCount] = await Promise.all([
            Doi.countDocuments({ chiHoiId: req.params.id }),
            Schedule.countDocuments({ chiHoiId: req.params.id }),
        ]);

        if (doiCount > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa Chi hội đang có Đội trực thuộc');
        }
        if (scheduleCount > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa Chi hội đang được tham chiếu bởi lịch đào tạo');
        }

        const chiHoi = await ChiHoi.findByIdAndDelete(req.params.id);
        if (!chiHoi) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Chi hội');
        res.json({ message: 'Đã xóa Chi hội' });
    } catch (err) {
        next(err);
    }
});

export { router as chiHoiRouter };
