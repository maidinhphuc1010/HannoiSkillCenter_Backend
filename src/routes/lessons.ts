// routes/lessons.ts
// Admin CRUD Lessons + PDF upload
// _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Lesson } from '../models/Lesson.js';
import { Topic } from '../models/Topic.js';
import { Schedule } from '../models/Schedule.js';
import { HttpError } from '../utils/HttpError.js';
import { createLessonSchema, updateLessonSchema } from '../validators/catalog.js';
import { paginationSchema } from '../validators/common.js';
import { env } from '../config/env.js';
import { getStorageDriver } from '../services/storage.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// PDF upload middleware
const pdfUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: env.MAX_PDF_SIZE_MB * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        if (file.mimetype === 'application/pdf') {
            cb(null, true);
        } else {
            cb(new HttpError(400, 'INVALID_FILE_TYPE', 'Chỉ chấp nhận tệp PDF'));
        }
    },
});

// GET /api/v1/lessons
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = {};

        if (req.query.topicId) filter.topicId = req.query.topicId;
        if (req.query.search) {
            filter.name = { $regex: req.query.search as string, $options: 'i' };
        }

        const [data, total] = await Promise.all([
            Lesson.find(filter).populate('topicId', 'name').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
            Lesson.countDocuments(filter),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/lessons
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = createLessonSchema.parse(req.body);

        // Validate topic exists
        const topic = await Topic.findById(body.topicId);
        if (!topic) throw new HttpError(400, 'VALIDATION_ERROR', 'Chủ đề không tồn tại');

        // Validate externalLink format
        if (body.externalLink && body.externalLink !== '') {
            if (!body.externalLink.startsWith('http://') && !body.externalLink.startsWith('https://')) {
                throw new HttpError(400, 'VALIDATION_ERROR', 'Link phải bắt đầu bằng http:// hoặc https://');
            }
        }

        const lesson = await Lesson.create(body);
        res.status(201).json(lesson.toJSON());
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/lessons/:id/upload-pdf — Upload PDF cho lesson
router.post('/:id/upload-pdf', pdfUpload.single('pdf'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const lesson = await Lesson.findById(req.params.id);
        if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Bài giảng');

        const file = req.file;
        if (!file) throw new HttpError(400, 'NO_FILES', 'Vui lòng chọn tệp PDF');

        const driver = getStorageDriver();
        const result = await driver.upload(file, 'pdfs');

        lesson.pdfUrl = result.url;
        await lesson.save();

        res.json({ message: 'Upload PDF thành công', pdfUrl: result.url });
    } catch (err) {
        next(err);
    }
});

// POST /api/v1/lessons/:id/upload-slide — Upload Slide cho lesson
router.post('/:id/upload-slide', pdfUpload.single('slide'), async (req: Request, res: Response, next: NextFunction) => {
    try {
        const lesson = await Lesson.findById(req.params.id);
        if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Bài giảng');

        const file = req.file;
        if (!file) throw new HttpError(400, 'NO_FILES', 'Vui lòng chọn tệp slide');

        const driver = getStorageDriver();
        const result = await driver.upload(file, 'slides');

        lesson.slideUrl = result.url;
        await lesson.save();

        res.json({ message: 'Upload slide thành công', slideUrl: result.url });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/lessons/:id
router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const lesson = await Lesson.findById(req.params.id).populate('topicId', 'name').lean();
        if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Bài giảng');
        res.json(lesson);
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/lessons/:id
router.patch('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const body = updateLessonSchema.parse(req.body);

        if (body.topicId) {
            const topic = await Topic.findById(body.topicId);
            if (!topic) throw new HttpError(400, 'VALIDATION_ERROR', 'Chủ đề không tồn tại');
        }

        if (body.externalLink && body.externalLink !== '') {
            if (!body.externalLink.startsWith('http://') && !body.externalLink.startsWith('https://')) {
                throw new HttpError(400, 'VALIDATION_ERROR', 'Link phải bắt đầu bằng http:// hoặc https://');
            }
        }

        const lesson = await Lesson.findByIdAndUpdate(req.params.id, { $set: body }, { new: true, runValidators: true });
        if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Bài giảng');
        res.json(lesson.toJSON());
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/lessons/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const scheduleCount = await Schedule.countDocuments({ lessonId: req.params.id });
        if (scheduleCount > 0) {
            throw new HttpError(409, 'CONFLICT', 'Không thể xóa Bài giảng đang được tham chiếu bởi lịch đào tạo');
        }
        const lesson = await Lesson.findByIdAndDelete(req.params.id);
        if (!lesson) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy Bài giảng');
        res.json({ message: 'Đã xóa Bài giảng' });
    } catch (err) {
        next(err);
    }
});

export { router as lessonsRouter };
