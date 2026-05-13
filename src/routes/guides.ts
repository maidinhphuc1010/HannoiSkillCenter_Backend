// routes/guides.ts
// Admin CRUD HDV (Guides)
// _Requirements: 5.2_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Guide } from '../models/Guide.js';
import { Schedule } from '../models/Schedule.js';
import { HttpError } from '../utils/HttpError.js';
import { createGuideSchema, updateGuideSchema } from '../validators/catalog.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// GET /api/v1/guides
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = {};

        if (req.query.search) {
            filter.fullName = { $regex: req.query.search as string, $options: 'i' };
        }
        if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';

        const [data, total] = await Promise.all([
            Guide.find(filter).populate('favoriteTopicIds', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Guide.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/guides
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = createGuideSchema.parse(req.body);
        const guide = await Guide.create(body);
        res.status(201).json(guide.toJSON());
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/guides/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const guide = await Guide.findById(req.params.id).populate('favoriteTopicIds', 'name').lean();
        if (!guide) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy HDV');
        res.json(guide);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/guides/:id
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = updateGuideSchema.parse(req.body);
        const guide = await Guide.findByIdAndUpdate(req.params.id, { $set: body }, { new: true, runValidators: true });
        if (!guide) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy HDV');
        res.json(guide.toJSON());
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/guides/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const count = await Schedule.countDocuments({ guideId: req.params.id });
        if (count > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa HDV đang được tham chiếu bởi lịch đào tạo');
        }
        const guide = await Guide.findByIdAndDelete(req.params.id);
        if (!guide) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy HDV');
        res.json({ message: 'Đã xóa HDV' });
    } catch (err) {
        next(err);
    }
});

export { router as guidesRouter };
