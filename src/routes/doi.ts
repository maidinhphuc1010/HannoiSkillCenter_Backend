// routes/doi.ts
// Admin CRUD Đội
// _Requirements: 5.4_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Doi } from '../models/Doi.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';
import { createDoiSchema, updateDoiSchema } from '../validators/catalog.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// GET /api/v1/doi
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = {};

        if (req.query.chiHoiId) filter.chiHoiId = req.query.chiHoiId;
        if (req.query.search) {
            filter.name = { $regex: req.query.search as string, $options: 'i' };
        }

        const [data, total] = await Promise.all([
            Doi.find(filter).populate('chiHoiId', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Doi.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/doi
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = createDoiSchema.parse(req.body);
        const doi = await Doi.create(body);
        res.status(201).json(doi.toJSON());
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/doi/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const doi = await Doi.findById(req.params.id).populate('chiHoiId', 'name').lean();
        if (!doi) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Đội');
        res.json(doi);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/doi/:id
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = updateDoiSchema.parse(req.body);
        const doi = await Doi.findByIdAndUpdate(req.params.id, { $set: body }, { new: true, runValidators: true });
        if (!doi) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Đội');
        res.json(doi.toJSON());
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/doi/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        // Kiểm tra tham chiếu từ User
        const userCount = await User.countDocuments({ doiId: req.params.id });
        if (userCount > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa Đội đang có thành viên');
        }

        const doi = await Doi.findByIdAndDelete(req.params.id);
        if (!doi) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Đội');
        res.json({ message: 'Đã xóa Đội' });
    } catch (err) {
        next(err);
    }
});

export { router as doiRouter };
