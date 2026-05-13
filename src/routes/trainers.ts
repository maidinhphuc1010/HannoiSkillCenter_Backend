// routes/trainers.ts
// Admin CRUD HLV (Trainers)
// _Requirements: 5.1_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Trainer } from '../models/Trainer.js';
import { Schedule } from '../models/Schedule.js';
import { HttpError } from '../utils/HttpError.js';
import { createTrainerSchema, updateTrainerSchema } from '../validators/catalog.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// GET /api/v1/trainers
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = {};

        if (req.query.search) {
            filter.fullName = { $regex: req.query.search as string, $options: 'i' };
        }
        if (req.query.isActive !== undefined) filter.isActive = req.query.isActive === 'true';

        const [data, total] = await Promise.all([
            Trainer.find(filter).populate('favoriteTopicIds', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Trainer.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/trainers
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = createTrainerSchema.parse(req.body);
        const trainer = await Trainer.create(body);
        res.status(201).json(trainer.toJSON());
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/trainers/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const trainer = await Trainer.findById(req.params.id).populate('favoriteTopicIds', 'name').lean();
        if (!trainer) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy HLV');
        res.json(trainer);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/trainers/:id
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = updateTrainerSchema.parse(req.body);
        const trainer = await Trainer.findByIdAndUpdate(req.params.id, { $set: body }, { new: true, runValidators: true });
        if (!trainer) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy HLV');
        res.json(trainer.toJSON());
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/trainers/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const count = await Schedule.countDocuments({ trainerId: req.params.id });
        if (count > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa HLV đang được tham chiếu bởi lịch đào tạo');
        }
        const trainer = await Trainer.findByIdAndDelete(req.params.id);
        if (!trainer) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy HLV');
        res.json({ message: 'Đã xóa HLV' });
    } catch (err) {
        next(err);
    }
});

export { router as trainersRouter };
