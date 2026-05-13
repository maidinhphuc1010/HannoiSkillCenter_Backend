// routes/participations.ts
// TNV đăng ký tham gia lịch đào tạo
// _Requirements: 16_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Participation } from '../models/Participation.js';
import { Schedule } from '../models/Schedule.js';
import { HttpError } from '../utils/HttpError.js';
import { paginationSchema, dateRangeSchema } from '../validators/common.js';
import { emitParticipationRegistered, emitParticipationCancelled } from '../config/socket.js';
import { notifyParticipationRegistered, notifyParticipationCancelled } from '../services/notification.service.js';
import { User } from '../models/User.js';

const router = Router();

// ─── TNV xem lịch giảng (public cho tnv) ────────────────────────────────────

router.get(
    '/schedules',
    requireAuth,
    requireRole('tnv'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { page, limit } = paginationSchema.parse(req.query);
            const { from, to } = dateRangeSchema.parse(req.query);
            const filter: Record<string, unknown> = { status: 'scheduled' };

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
                    .sort({ startAt: 1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                Schedule.countDocuments(filter),
            ]);

            // Đánh dấu lịch mà TNV đã đăng ký
            const scheduleIds = data.map(s => s._id);
            const myParticipations = await Participation.find({
                tnvId: req.user!.id,
                scheduleId: { $in: scheduleIds },
            }).lean();
            const registeredSet = new Set(myParticipations.map(p => p.scheduleId.toString()));

            const result = data.map(s => ({
                ...s,
                isRegistered: registeredSet.has(s._id.toString()),
            }));

            res.json({ data: result, total, page, limit, totalPages: Math.ceil(total / limit) });
        } catch (err) {
            next(err);
        }
    },
);

// ─── TNV đăng ký tham gia ────────────────────────────────────────────────────

router.post(
    '/register/:scheduleId',
    requireAuth,
    requireRole('tnv'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { scheduleId } = req.params;

            const schedule = await Schedule.findById(scheduleId);
            if (!schedule) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy lịch đào tạo');

            if (schedule.status !== 'scheduled') {
                throw new HttpError(409, 'CONFLICT', 'Lịch này không còn mở đăng ký');
            }

            // Kiểm tra đã đăng ký chưa
            const existing = await Participation.findOne({
                scheduleId,
                tnvId: req.user!.id,
            });
            if (existing) {
                throw new HttpError(409, 'CONFLICT', 'Bạn đã đăng ký lịch này');
            }

            const participation = await Participation.create({
                scheduleId,
                tnvId: req.user!.id,
            });

            // Emit realtime cho ủy viên phụ trách
            emitParticipationRegistered(scheduleId!, schedule.uyVienId.toString(), participation.toJSON());

            // Thông báo cho ủy viên
            const tnvUser = await User.findById(req.user!.id).select('fullName').lean();
            notifyParticipationRegistered(
                schedule.uyVienId.toString(),
                tnvUser?.fullName || 'TNV',
                scheduleId!,
            );

            res.status(201).json(participation.toJSON());
        } catch (err) {
            next(err);
        }
    },
);

// ─── TNV hủy đăng ký ────────────────────────────────────────────────────────

router.delete(
    '/register/:scheduleId',
    requireAuth,
    requireRole('tnv'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await Participation.findOneAndDelete({
                scheduleId: req.params.scheduleId,
                tnvId: req.user!.id,
            });

            if (!result) {
                throw new HttpError(404, 'NOT_FOUND', 'Bạn chưa đăng ký lịch này');
            }

            // Emit realtime cho ủy viên phụ trách
            const schedule = await Schedule.findById(req.params.scheduleId).select('uyVienId').lean();
            if (schedule) {
                emitParticipationCancelled(req.params.scheduleId!, schedule.uyVienId.toString());

                // Thông báo cho ủy viên
                const tnvUser = await User.findById(req.user!.id).select('fullName').lean();
                notifyParticipationCancelled(
                    schedule.uyVienId.toString(),
                    tnvUser?.fullName || 'TNV',
                    req.params.scheduleId!,
                );
            }

            res.json({ message: 'Đã hủy đăng ký' });
        } catch (err) {
            next(err);
        }
    },
);

// ─── TNV xem lịch đã đăng ký ────────────────────────────────────────────────

router.get(
    '/my-schedules',
    requireAuth,
    requireRole('tnv'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { page, limit } = paginationSchema.parse(req.query);

            const filter = { tnvId: req.user!.id };

            const [data, total] = await Promise.all([
                Participation.find(filter)
                    .populate({
                        path: 'scheduleId',
                        populate: [
                            { path: 'topicId', select: 'name' },
                            { path: 'lessonId', select: 'name' },
                            { path: 'trainerId', select: 'fullName' },
                            { path: 'guideId', select: 'fullName' },
                        ],
                    })
                    .sort({ registeredAt: -1 })
                    .skip((page - 1) * limit)
                    .limit(limit)
                    .lean(),
                Participation.countDocuments(filter),
            ]);

            res.json({
                data: data.map(p => ({ ...p.scheduleId as object, registeredAt: p.registeredAt })),
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            });
        } catch (err) {
            next(err);
        }
    },
);

export { router as participationsRouter };
