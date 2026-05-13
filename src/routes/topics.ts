// routes/topics.ts
// Admin CRUD Topics
// _Requirements: 6.1_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Topic } from '../models/Topic.js';
import { Lesson } from '../models/Lesson.js';
import { HttpError } from '../utils/HttpError.js';
import { createTopicSchema, updateTopicSchema } from '../validators/catalog.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// GET /api/v1/topics
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = {};

        if (req.query.search) {
            filter.name = { $regex: req.query.search as string, $options: 'i' };
        }

        const [data, total] = await Promise.all([
            Topic.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Topic.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/topics
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = createTopicSchema.parse(req.body);
        const topic = await Topic.create(body);
        res.status(201).json(topic.toJSON());
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/topics/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const topic = await Topic.findById(req.params.id).lean();
        if (!topic) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Chủ đề');
        res.json(topic);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/topics/:id
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = updateTopicSchema.parse(req.body);
        const topic = await Topic.findByIdAndUpdate(req.params.id, { $set: body }, { new: true, runValidators: true });
        if (!topic) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Chủ đề');
        res.json(topic.toJSON());
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/topics/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const lessonCount = await Lesson.countDocuments({ topicId: req.params.id });
        if (lessonCount > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa Chủ đề đang có Bài giảng');
        }
        const topic = await Topic.findByIdAndDelete(req.params.id);
        if (!topic) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Chủ đề');
        res.json({ message: 'Đã xóa Chủ đề' });
    } catch (err) {
        next(err);
    }
});

export { router as topicsRouter };
