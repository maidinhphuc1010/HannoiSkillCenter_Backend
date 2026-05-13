// routes/reports.ts
// Report management
// _Requirements: 11, 13_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Report } from '../models/Report.js';
import { Schedule } from '../models/Schedule.js';
import { HttpError } from '../utils/HttpError.js';
import { createReportSchema } from '../validators/report.js';
import { paginationSchema, dateRangeSchema } from '../validators/common.js';
import { env } from '../config/env.js';
import { getStorageDriver } from '../services/storage.js';
import { emitReportCreated } from '../config/socket.js';
import { notifyReportCreated } from '../services/notification.service.js';

const router = Router();

// Image upload middleware for reports
const reportImageUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: env.MAX_IMAGE_SIZE_MB * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
        const allowed = ['image/jpeg', 'image/png', 'image/webp'];
        if (allowed.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new HttpError(400, 'INVALID_FILE_TYPE', 'Định dạng ảnh không được hỗ trợ'));
        }
    },
});

// ─── Ủy viên nộp báo cáo ────────────────────────────────────────────────────

router.post(
    '/',
    requireAuth,
    requireRole('uy_vien'),
    reportImageUpload.array('images', 5),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const body = createReportSchema.parse(req.body);
            const files = req.files as Express.Multer.File[];

            // Validate số lượng ảnh
            if (!files || files.length < 3 || files.length > 5) {
                throw new HttpError(400, 'VALIDATION_ERROR', 'Báo cáo yêu cầu tối thiểu 3 và tối đa 5 ảnh');
            }

            // Kiểm tra schedule tồn tại
            const schedule = await Schedule.findById(body.scheduleId);
            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Kiểm tra quyền sở hữu
            if (schedule.uyVienId.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            // Kiểm tra trạng thái
            if (schedule.status === 'reported') {
                throw new HttpError(409, 'CONFLICT', 'Lịch đã được báo cáo');
            }
            if (schedule.status === 'cancelled') {
                throw new HttpError(409, 'CONFLICT', 'Không thể báo cáo lịch đã hủy');
            }

            // Upload ảnh
            const driver = getStorageDriver();
            const uploadResults = await Promise.all(
                files.map(file => driver.upload(file, 'reports')),
            );
            const imageUrls = uploadResults.map(r => r.url);

            // Tạo report
            const report = await Report.create({
                scheduleId: body.scheduleId,
                createdBy: req.user!.id,
                images: imageUrls,
                hasEvaluation: body.hasEvaluation,
                hasOpeningActivity: body.hasOpeningActivity,
                additionalNotes: body.additionalNotes,
                // Thông tin thực tế
                actualStartAt: body.actualStartAt,
                actualLocation: body.actualLocation,
                actualAudience: body.actualAudience,
                actualExpectedCount: body.actualExpectedCount,
                actualAttendeeCount: body.actualAttendeeCount,
                actualTrainerName: body.actualTrainerName,
                actualGuideName: body.actualGuideName,
                actualTopicName: body.actualTopicName,
                actualLessonName: body.actualLessonName,
            });

            // Cập nhật trạng thái schedule
            schedule.status = 'reported';
            await schedule.save();

            emitReportCreated(report.toJSON());

            // Thông báo cho admin
            const User = (await import('../models/User.js')).User;
            const reporter = await User.findById(req.user!.id).select('fullName').lean();
            notifyReportCreated(report, reporter?.fullName || 'Ủy viên');

            res.status(201).json(report.toJSON());
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin liệt kê báo cáo ──────────────────────────────────────────────────

router.get(
    '/',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { page, limit } = paginationSchema.parse(req.query);
            const filter: Record<string, unknown> = {};

            if (req.user!.role === 'uy_vien') {
                filter.createdBy = req.user!.id;
            }

            const [data, total] = await Promise.all([
                Report.find(filter)
                    .populate('scheduleId', 'startAt endAt location audience')
                    .populate('createdBy', 'fullName email')
                    .sort({ createdAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                Report.countDocuments(filter),
            ]);

            res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit) });
        } catch (err) {
            next(err);
        }
    },
);

// ─── Chi tiết báo cáo ───────────────────────────────────────────────────────

router.get(
    '/:id',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const report = await Report.findById(req.params.id)
                .populate({
                    path: 'scheduleId',
                    populate: [
                        { path: 'topicId', select: 'name description' },
                        { path: 'lessonId', select: 'name description pdfUrl externalLink topicId' },
                        { path: 'trainerId', select: 'fullName phone email specialty' },
                        { path: 'guideId', select: 'fullName phone email' },
                        { path: 'uyVienId', select: 'fullName email phone' },
                        { path: 'chiHoiId', select: 'name description' },
                    ],
                })
                .populate('createdBy', 'fullName email')
                .lean();

            if (!report) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy báo cáo');

            // Ủy viên chỉ xem báo cáo của mình
            if (req.user!.role === 'uy_vien' && report.createdBy?._id?.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            res.json(report);
        } catch (err) {
            next(err);
        }
    },
);

// ─── So sánh: Lịch ban đầu vs Lịch thay đổi vs Báo cáo thực tế ────────────

router.get(
    '/:id/comparison',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const report = await Report.findById(req.params.id)
                .populate('createdBy', 'fullName email')
                .lean();

            if (!report) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy báo cáo');

            // Ủy viên chỉ xem của mình
            if (req.user!.role === 'uy_vien' && report.createdBy?._id?.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            // Lấy schedule hiện tại (đã thay đổi nếu có)
            const { Schedule } = await import('../models/Schedule.js');
            const schedule = await Schedule.findById(report.scheduleId)
                .populate('topicId', 'name')
                .populate('lessonId', 'name')
                .populate('trainerId', 'fullName')
                .populate('guideId', 'fullName')
                .lean();

            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Lấy lịch sử thay đổi (bản gốc = snapshot đầu tiên)
            const { ScheduleChangeLog } = await import('../models/ScheduleChangeLog.js');
            const firstLog = await ScheduleChangeLog.findOne({ scheduleId: report.scheduleId })
                .sort({ changedAt: 1 })
                .lean();

            const changeLogs = await ScheduleChangeLog.find({ scheduleId: report.scheduleId })
                .populate('changedBy', 'fullName')
                .sort({ changedAt: 1 })
                .lean();

            // Bản gốc (trước mọi thay đổi)
            const original = firstLog ? firstLog.before : {
                startAt: schedule.startAt,
                location: schedule.location,
                audience: schedule.audience,
                expectedCount: schedule.expectedCount,
                topicName: (schedule.topicId as any)?.name,
                lessonName: (schedule.lessonId as any)?.name,
                trainerName: (schedule.trainerId as any)?.fullName,
                guideName: (schedule.guideId as any)?.fullName,
            };

            // Lịch hiện tại (sau thay đổi)
            const current = {
                startAt: schedule.startAt,
                location: schedule.location,
                audience: schedule.audience,
                expectedCount: schedule.expectedCount,
                topicName: (schedule.topicId as any)?.name,
                lessonName: (schedule.lessonId as any)?.name,
                trainerName: (schedule.trainerId as any)?.fullName,
                guideName: (schedule.guideId as any)?.fullName,
                status: schedule.status,
            };

            // Báo cáo thực tế
            const actual = {
                startAt: report.actualStartAt || schedule.startAt,
                location: report.actualLocation || schedule.location,
                audience: report.actualAudience || schedule.audience,
                expectedCount: report.actualExpectedCount ?? schedule.expectedCount,
                attendeeCount: report.actualAttendeeCount,
                topicName: report.actualTopicName || (schedule.topicId as any)?.name,
                lessonName: report.actualLessonName || (schedule.lessonId as any)?.name,
                trainerName: report.actualTrainerName || (schedule.trainerId as any)?.fullName,
                guideName: report.actualGuideName || (schedule.guideId as any)?.fullName,
                hasEvaluation: report.hasEvaluation,
                hasOpeningActivity: report.hasOpeningActivity,
                additionalNotes: report.additionalNotes,
                images: report.images,
            };

            res.json({
                original,       // Lịch ban đầu
                current,        // Lịch sau thay đổi (nếu có)
                actual,         // Báo cáo thực tế
                changeLogs,     // Lịch sử thay đổi
                hasChanges: changeLogs.length > 0,
            });
        } catch (err) {
            next(err);
        }
    },
);

export { router as reportsRouter };
