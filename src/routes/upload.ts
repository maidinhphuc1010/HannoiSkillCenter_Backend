// routes/upload.ts
// Upload endpoints cho ảnh và video — chỉ ủy viên trở lên được phép upload.
import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { getStorageDriver } from '../services/storage.js';
import { HttpError } from '../utils/HttpError.js';

const router = Router();

// Multer dùng memory storage (buffer) để sau đó gửi lên GCS hoặc ghi local
const imageUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: env.MAX_IMAGE_SIZE_MB * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new HttpError(400, 'INVALID_FILE_TYPE', 'Chỉ chấp nhận ảnh JPG, PNG, WebP'));
        }
    },
});

const videoUpload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: env.MAX_VIDEO_SIZE_MB * 1024 * 1024,
    },
    fileFilter: (_req, file, cb) => {
        const allowed = ['video/mp4', 'video/webm', 'video/quicktime'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new HttpError(400, 'INVALID_FILE_TYPE', 'Chỉ chấp nhận video MP4, WebM, MOV'));
        }
    },
});

// ─── Upload ảnh (nhiều file) ─────────────────────────────────────────────────
router.post(
    '/images',
    requireAuth,
    requireRole('uy_vien', 'admin'),
    imageUpload.array('images', 5),
    async (req, res, next) => {
        try {
            const files = req.files as Express.Multer.File[];
            if (!files || files.length === 0) {
                throw new HttpError(400, 'NO_FILES', 'Vui lòng chọn ít nhất 1 ảnh');
            }

            const driver = getStorageDriver();
            const results = await Promise.all(
                files.map((file) => driver.upload(file, 'images')),
            );

            res.status(201).json({
                message: 'Upload ảnh thành công',
                files: results,
            });
        } catch (err) {
            next(err);
        }
    },
);

// ─── Upload video (1 file) ───────────────────────────────────────────────────
router.post(
    '/videos',
    requireAuth,
    requireRole('uy_vien', 'admin'),
    videoUpload.single('video'),
    async (req, res, next) => {
        try {
            const file = req.file;
            if (!file) {
                throw new HttpError(400, 'NO_FILES', 'Vui lòng chọn 1 video');
            }

            const driver = getStorageDriver();
            const result = await driver.upload(file, 'videos');

            res.status(201).json({
                message: 'Upload video thành công',
                file: result,
            });
        } catch (err) {
            next(err);
        }
    },
);

export { router as uploadRouter };
