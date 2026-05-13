// routes/schedules.ts
// Schedule CRUD + Change History
// _Requirements: 7, 8, 9, 10, 12_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Schedule } from '../models/Schedule.js';
import { ScheduleChangeLog } from '../models/ScheduleChangeLog.js';
import { Lesson } from '../models/Lesson.js';
import { Participation } from '../models/Participation.js';
import { User } from '../models/User.js';
import { HttpError } from '../utils/HttpError.js';
import { createScheduleSchema, updateScheduleSchema, cancelScheduleSchema } from '../validators/schedule.js';
import { paginationSchema, dateRangeSchema } from '../validators/common.js';
import { emitScheduleCreated, emitScheduleUpdated, emitScheduleCancelled } from '../config/socket.js';
import { notifyScheduleCreated, notifyScheduleUpdated, notifyScheduleCancelled } from '../services/notification.service.js';
import { RegistrationLock } from '../models/RegistrationLock.js';

const router = Router();

// ─── Tạo Schedule (Admin hoặc Ủy viên) ──────────────────────────────────────

router.post(
    '/',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const body = createScheduleSchema.parse(req.body);

            // Kiểm tra khóa đăng ký (chỉ áp dụng cho ủy viên)
            if (req.user!.role === 'uy_vien') {
                const now = new Date();
                const activeLock = await RegistrationLock.findOne({
                    lockedFrom: { $lte: now },
                    lockedUntil: { $gte: now },
                    isManuallyUnlocked: false,
                }).lean();

                if (activeLock) {
                    const opensAt = new Date(activeLock.lockedUntil).toLocaleDateString('vi-VN');
                    throw new HttpError(
                        403,
                        'REGISTRATION_LOCKED',
                        `Đăng ký lịch đang bị đóng: ${activeLock.reason}. Mở lại vào ${opensAt}`,
                    );
                }
            }

            // Validate: startAt phải nằm trong tuần tiếp theo (thứ 2 → CN tuần sau)
            const now = new Date();
            const dayOfWeek = now.getDay() || 7; // Sunday = 7
            // Thứ 2 tuần sau
            const nextMonday = new Date(now);
            nextMonday.setDate(now.getDate() + (8 - dayOfWeek));
            nextMonday.setHours(0, 0, 0, 0);
            // Chủ nhật tuần sau (cuối ngày)
            const nextSunday = new Date(nextMonday);
            nextSunday.setDate(nextMonday.getDate() + 6);
            nextSunday.setHours(23, 59, 59, 999);

            const startAt = new Date(body.startAt);

            // Ủy viên chỉ được chọn ngày trong tuần sau
            // Admin không bị giới hạn
            if (req.user!.role === 'uy_vien') {
                if (startAt < nextMonday || startAt > nextSunday) {
                    throw new HttpError(400, 'VALIDATION_ERROR', 'Chỉ được đăng ký lịch cho tuần tiếp theo');
                }
            }

            // Validate: Lesson thuộc Topic
            const lesson = await Lesson.findById(body.lessonId);
            if (!lesson) throw new HttpError(400, 'VALIDATION_ERROR', 'Bài giảng không tồn tại');
            if (lesson.topicId.toString() !== body.topicId) {
                throw new HttpError(400, 'VALIDATION_ERROR', 'Bài giảng không thuộc chủ đề đã chọn');
            }

            const scheduleData: Record<string, unknown> = {
                ...body,
                createdBy: req.user!.id,
                status: 'scheduled',
            };

            // Nếu Ủy viên tạo → tự gán uyVienId = chính mình
            if (req.user!.role === 'uy_vien') {
                scheduleData.uyVienId = req.user!.id;
            } else if (!body.uyVienId) {
                throw new HttpError(400, 'VALIDATION_ERROR', 'Admin phải chỉ định Ủy viên phụ trách');
            }

            const schedule = await Schedule.create(scheduleData);
            emitScheduleCreated(schedule.toJSON());

            // Thông báo cho admin
            const creator = await User.findById(req.user!.id).select('fullName').lean();
            notifyScheduleCreated(schedule, creator?.fullName || 'Người dùng');

            res.status(201).json(schedule.toJSON());
        } catch (err) {
            next(err);
        }
    },
);

// ─── Liệt kê Schedule (Admin: tất cả, Ủy viên: của mình) ───────────────────

router.get(
    '/',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { page, limit } = paginationSchema.parse(req.query);
            const { from, to } = dateRangeSchema.parse(req.query);
            const filter: Record<string, unknown> = {};

            // Ủy viên chỉ thấy lịch của mình
            if (req.user!.role === 'uy_vien') {
                filter.uyVienId = req.user!.id;
            }

            if (req.query.status) filter.status = req.query.status;
            if (req.query.uyVienId && req.user!.role === 'admin') filter.uyVienId = req.query.uyVienId;

            if (from || to) {
                filter.startAt = {};
                if (from) (filter.startAt as Record<string, unknown>).$gte = from;
                if (to) (filter.startAt as Record<string, unknown>).$lte = to;
            }

            const [data, total] = await Promise.all([
                Schedule.find(filter)
                    .populate('topicId', 'name')
                    .populate('lessonId', 'name')
                    .populate('trainerId', 'fullName')
                    .populate('guideId', 'fullName')
                    .populate('uyVienId', 'fullName email')
                    .sort({ startAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                Schedule.countDocuments(filter),
            ]);

            // Đếm số TNV đã đăng ký cho mỗi schedule
            const scheduleIds = data.map(s => s._id);
            const participationCounts = await Participation.aggregate([
                { $match: { scheduleId: { $in: scheduleIds } } },
                { $group: { _id: '$scheduleId', count: { $sum: 1 } } },
            ]);
            const countMap = new Map(participationCounts.map(p => [p._id.toString(), p.count]));

            const result = data.map(s => ({
                ...s,
                participantCount: countMap.get(s._id.toString()) || 0,
            }));

            res.json({ data: result, total, page, limit, totalPages: Math.ceil(total / limit) });
        } catch (err) {
            next(err);
        }
    },
);

// ─── Chi tiết Schedule ───────────────────────────────────────────────────────

router.get(
    '/:id',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const schedule = await Schedule.findById(req.params.id)
                .populate('topicId', 'name')
                .populate('lessonId', 'name')
                .populate('trainerId', 'fullName phone email specialty')
                .populate('guideId', 'fullName phone email')
                .populate('uyVienId', 'fullName email')
                .populate('chiHoiId', 'name')
                .lean();

            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Ủy viên chỉ xem lịch của mình
            if (req.user!.role === 'uy_vien' && schedule.uyVienId?._id?.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            // Lấy danh sách TNV đã đăng ký
            const participants = await Participation.find({ scheduleId: req.params.id })
                .populate('tnvId', 'fullName email')
                .lean();

            res.json({
                ...schedule,
                participants: participants.map(p => p.tnvId),
                participantCount: participants.length,
            });
        } catch (err) {
            next(err);
        }
    },
);

// ─── Cập nhật Schedule ───────────────────────────────────────────────────────

router.patch(
    '/:id',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const body = updateScheduleSchema.parse(req.body);
            const { changeReason, ...updateFields } = body;

            const schedule = await Schedule.findById(req.params.id);
            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Ủy viên chỉ sửa lịch của mình
            if (req.user!.role === 'uy_vien' && schedule.uyVienId.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            // Không cho sửa lịch đã báo cáo
            if (schedule.status === 'reported') {
                throw new HttpError(409, 'CONFLICT', 'Không thể thay đổi lịch đã báo cáo');
            }

            // Không cho sửa lịch đã hủy
            if (schedule.status === 'cancelled') {
                throw new HttpError(409, 'CONFLICT', 'Không thể thay đổi lịch đã hủy');
            }

            // Validate startAt trong tuần sau nếu thay đổi (chỉ áp dụng cho ủy viên)
            if (updateFields.startAt && req.user!.role === 'uy_vien') {
                const now = new Date();
                const dayOfWeek = now.getDay() || 7;
                const nextMonday = new Date(now);
                nextMonday.setDate(now.getDate() + (8 - dayOfWeek));
                nextMonday.setHours(0, 0, 0, 0);
                const nextSunday = new Date(nextMonday);
                nextSunday.setDate(nextMonday.getDate() + 6);
                nextSunday.setHours(23, 59, 59, 999);

                const newStartAt = new Date(updateFields.startAt);
                if (newStartAt < nextMonday || newStartAt > nextSunday) {
                    throw new HttpError(400, 'VALIDATION_ERROR', 'Chỉ được chọn ngày trong tuần tiếp theo');
                }
            }

            // Validate Lesson thuộc Topic nếu thay đổi
            if (updateFields.lessonId || updateFields.topicId) {
                const lessonId = updateFields.lessonId || schedule.lessonId.toString();
                const topicId = updateFields.topicId || schedule.topicId.toString();
                const lesson = await Lesson.findById(lessonId);
                if (!lesson) throw new HttpError(400, 'VALIDATION_ERROR', 'Bài giảng không tồn tại');
                if (lesson.topicId.toString() !== topicId) {
                    throw new HttpError(400, 'VALIDATION_ERROR', 'Bài giảng không thuộc chủ đề đã chọn');
                }
            }

            // Snapshot before
            const before = schedule.toObject();

            // Apply update
            Object.assign(schedule, updateFields);
            await schedule.save();

            // Ghi ScheduleChangeLog
            await ScheduleChangeLog.create({
                scheduleId: schedule._id,
                changedBy: req.user!.id,
                action: 'edit',
                before,
                after: schedule.toObject(),
                reason: changeReason,
            });

            emitScheduleUpdated(schedule.toJSON(), schedule.uyVienId.toString());

            // Thông báo cho admin
            const updater = await User.findById(req.user!.id).select('fullName').lean();
            notifyScheduleUpdated(schedule, updater?.fullName || 'Người dùng');

            res.json(schedule.toJSON());
        } catch (err) {
            next(err);
        }
    },
);

// ─── Hủy Schedule ────────────────────────────────────────────────────────────

router.post(
    '/:id/cancel',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { cancelReason } = cancelScheduleSchema.parse(req.body);

            const schedule = await Schedule.findById(req.params.id);
            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Ủy viên chỉ hủy lịch của mình
            if (req.user!.role === 'uy_vien' && schedule.uyVienId.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            if (schedule.status === 'reported') {
                throw new HttpError(409, 'CONFLICT', 'Không thể thay đổi lịch đã báo cáo');
            }

            if (schedule.status === 'cancelled') {
                throw new HttpError(409, 'CONFLICT', 'Lịch đã được hủy trước đó');
            }

            const before = schedule.toObject();
            schedule.status = 'cancelled';
            await schedule.save();

            await ScheduleChangeLog.create({
                scheduleId: schedule._id,
                changedBy: req.user!.id,
                action: 'cancel',
                before,
                after: schedule.toObject(),
                reason: cancelReason,
            });

            emitScheduleCancelled(schedule.toJSON(), schedule.uyVienId.toString());

            // Thông báo cho admin
            const canceller = await User.findById(req.user!.id).select('fullName').lean();
            notifyScheduleCancelled(schedule, canceller?.fullName || 'Người dùng');

            res.json(schedule.toJSON());
        } catch (err) {
            next(err);
        }
    },
);

// ─── Lịch sử thay đổi ───────────────────────────────────────────────────────

router.get(
    '/:id/history',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const schedule = await Schedule.findById(req.params.id);
            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Ủy viên chỉ xem lịch sử của lịch mình
            if (req.user!.role === 'uy_vien' && schedule.uyVienId.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            const logs = await ScheduleChangeLog.find({ scheduleId: req.params.id })
                .populate('changedBy', 'fullName email')
                .sort({ changedAt: 1 })
                .lean();

            res.json(logs);
        } catch (err) {
            next(err);
        }
    },
);

// ─── So sánh diff (bản gốc vs hiện tại) ─────────────────────────────────────

router.get(
    '/:id/diff',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const schedule = await Schedule.findById(req.params.id).lean();
            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Lấy snapshot đầu tiên (bản gốc)
            const firstLog = await ScheduleChangeLog.findOne({ scheduleId: req.params.id })
                .sort({ changedAt: 1 })
                .lean();

            const original = firstLog ? firstLog.before : schedule;
            const current = schedule;

            res.json({ original, current });
        } catch (err) {
            next(err);
        }
    },
);

// ─── Ủy viên: Xem tài liệu bài giảng (slide, giáo trình) của lịch đã đăng ký

router.get(
    '/:id/materials',
    requireAuth,
    requireRole('admin', 'uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const schedule = await Schedule.findById(req.params.id)
                .populate('lessonId', 'name description pdfUrl slideUrl externalLink')
                .populate('topicId', 'name')
                .lean();

            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            // Ủy viên chỉ xem tài liệu lịch của mình
            if (req.user!.role === 'uy_vien' && schedule.uyVienId.toString() !== req.user!.id) {
                throw new HttpError(403, 'AUTH_FORBIDDEN', 'Bạn không có quyền truy cập');
            }

            const lesson = schedule.lessonId as any;

            res.json({
                scheduleId: schedule._id,
                topicName: (schedule.topicId as any)?.name,
                lesson: {
                    _id: lesson?._id,
                    name: lesson?.name,
                    description: lesson?.description,
                    pdfUrl: lesson?.pdfUrl || null,
                    slideUrl: lesson?.slideUrl || null,
                    externalLink: lesson?.externalLink || null,
                },
            });
        } catch (err) {
            next(err);
        }
    },
);

export { router as schedulesRouter };
