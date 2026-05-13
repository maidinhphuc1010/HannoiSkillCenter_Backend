// routes/lookup.ts
// Endpoint chỉ đọc (read-only) cho Ủy viên lấy danh sách HLV, HDV, Topics, Lessons
// khi đăng ký lịch đào tạo. Không cần quyền admin.
// _Requirements: 9.1_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Trainer } from '../models/Trainer.js';
import { Guide } from '../models/Guide.js';
import { Topic } from '../models/Topic.js';
import { Lesson } from '../models/Lesson.js';
import { ChiHoi } from '../models/ChiHoi.js';

const router = Router();

// Ủy viên và Admin đều có thể dùng lookup
router.use(requireAuth, requireRole('admin', 'uy_vien'));

// GET /api/v1/lookup/trainers — Danh sách HLV (chỉ active, dùng cho Select)
router.get('/trainers', async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const data = await Trainer.find({ isActive: true })
            .select('_id fullName phone email favoriteTopicIds')
            .populate('favoriteTopicIds', 'name')
            .sort({ fullName: 1 })
            .lean();
        res.json(data);
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/lookup/guides — Danh sách HDV (chỉ active, dùng cho Select)
router.get('/guides', async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const data = await Guide.find({ isActive: true })
            .select('_id fullName phone email favoriteTopicIds')
            .populate('favoriteTopicIds', 'name')
            .sort({ fullName: 1 })
            .lean();
        res.json(data);
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/lookup/topics — Danh sách Chủ đề (dùng cho Select)
router.get('/topics', async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const data = await Topic.find()
            .select('_id name')
            .sort({ name: 1 })
            .lean();
        res.json(data);
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/lookup/lessons — Danh sách Bài giảng (lọc theo topicId)
router.get('/lessons', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const filter: Record<string, unknown> = {};
        if (req.query.topicId) {
            filter.topicId = req.query.topicId;
        }

        const data = await Lesson.find(filter)
            .select('_id name topicId pdfUrl externalLink')
            .sort({ name: 1 })
            .lean();
        res.json(data);
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/lookup/chi-hoi — Danh sách Chi hội (dùng cho Select)
router.get('/chi-hoi', async (_req: Request, res: Response, next: NextFunction) => {
    try {
        const data = await ChiHoi.find()
            .select('_id name')
            .sort({ name: 1 })
            .lean();
        res.json(data);
    } catch (err) {
        next(err);
    }
});

export { router as lookupRouter };
