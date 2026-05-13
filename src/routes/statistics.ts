// routes/statistics.ts
// Thống kê và xuất báo cáo
// _Requirements: 14, 15_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Schedule } from '../models/Schedule.js';
import { Report } from '../models/Report.js';
import { dateRangeSchema } from '../validators/common.js';

const router = Router();

// ─── Admin: Thống kê theo Topic ──────────────────────────────────────────────

router.get(
    '/by-topic',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const match: Record<string, unknown> = {};

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            const data = await Schedule.aggregate([
                { $match: match },
                { $group: { _id: '$topicId', total: { $sum: 1 }, scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } }, reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } }, cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } } } },
                { $lookup: { from: 'topics', localField: '_id', foreignField: '_id', as: 'topic' } },
                { $unwind: { path: '$topic', preserveNullAndEmptyArrays: true } },
                { $project: { _id: 1, topicName: '$topic.name', total: 1, scheduled: 1, reported: 1, cancelled: 1 } },
                { $sort: { total: -1 } },
            ]);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Thống kê theo Chi hội ───────────────────────────────────────────

router.get(
    '/by-chi-hoi',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const match: Record<string, unknown> = {};

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            const data = await Schedule.aggregate([
                { $match: { ...match, chiHoiId: { $ne: null } } },
                { $group: { _id: '$chiHoiId', total: { $sum: 1 }, scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } }, reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } }, cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } } } },
                { $lookup: { from: 'chihois', localField: '_id', foreignField: '_id', as: 'chiHoi' } },
                { $unwind: { path: '$chiHoi', preserveNullAndEmptyArrays: true } },
                { $project: { _id: 1, chiHoiName: '$chiHoi.name', total: 1, scheduled: 1, reported: 1, cancelled: 1 } },
                { $sort: { total: -1 } },
            ]);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Thống kê theo Trainer ────────────────────────────────────────────

router.get(
    '/by-trainer',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const match: Record<string, unknown> = {};

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            const data = await Schedule.aggregate([
                { $match: match },
                { $group: { _id: '$trainerId', total: { $sum: 1 }, scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } }, reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } }, cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } } } },
                { $lookup: { from: 'trainers', localField: '_id', foreignField: '_id', as: 'trainer' } },
                { $unwind: { path: '$trainer', preserveNullAndEmptyArrays: true } },
                { $project: { _id: 1, trainerName: '$trainer.fullName', total: 1, scheduled: 1, reported: 1, cancelled: 1 } },
                { $sort: { total: -1 } },
            ]);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Thống kê theo Guide ──────────────────────────────────────────────

router.get(
    '/by-guide',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const match: Record<string, unknown> = {};

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            const data = await Schedule.aggregate([
                { $match: match },
                { $group: { _id: '$guideId', total: { $sum: 1 }, scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } }, reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } }, cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } } } },
                { $lookup: { from: 'guides', localField: '_id', foreignField: '_id', as: 'guide' } },
                { $unwind: { path: '$guide', preserveNullAndEmptyArrays: true } },
                { $project: { _id: 1, guideName: '$guide.fullName', total: 1, scheduled: 1, reported: 1, cancelled: 1 } },
                { $sort: { total: -1 } },
            ]);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Thống kê theo Lesson ─────────────────────────────────────────────

router.get(
    '/by-lesson',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const match: Record<string, unknown> = {};

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            const data = await Schedule.aggregate([
                { $match: match },
                { $group: { _id: '$lessonId', total: { $sum: 1 }, scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } }, reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } }, cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } } } },
                { $lookup: { from: 'lessons', localField: '_id', foreignField: '_id', as: 'lesson' } },
                { $unwind: { path: '$lesson', preserveNullAndEmptyArrays: true } },
                { $project: { _id: 1, lessonName: '$lesson.name', total: 1, scheduled: 1, reported: 1, cancelled: 1 } },
                { $sort: { total: -1 } },
            ]);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Thống kê theo tuần/tháng/năm ────────────────────────────────────

// ─── Admin: Thống kê tổng hợp theo Chi hội (tất cả chỉ số) ──────────────────

router.get(
    '/by-chi-hoi/detail',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const match: Record<string, unknown> = { chiHoiId: { $ne: null } };

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            // Thống kê schedule theo chi hội
            const scheduleStats = await Schedule.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: '$chiHoiId',
                        totalSchedules: { $sum: 1 },
                        scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } },
                        reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } },
                        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
                    },
                },
                { $lookup: { from: 'chihois', localField: '_id', foreignField: '_id', as: 'chiHoi' } },
                { $unwind: { path: '$chiHoi', preserveNullAndEmptyArrays: true } },
            ]);

            // Lấy scheduleIds đã reported theo chi hội
            const reportedSchedules = await Schedule.find({
                ...match,
                status: 'reported',
            }).select('_id chiHoiId').lean();

            const reportedIdsByChiHoi = new Map<string, string[]>();
            for (const s of reportedSchedules) {
                const key = s.chiHoiId?.toString() || '';
                if (!reportedIdsByChiHoi.has(key)) reportedIdsByChiHoi.set(key, []);
                reportedIdsByChiHoi.get(key)!.push(s._id.toString());
            }

            // Thống kê report (lượng giá, sinh hoạt đầu giờ) theo chi hội
            const allReportedIds = reportedSchedules.map(s => s._id);
            const reportStats = await Report.aggregate([
                { $match: { scheduleId: { $in: allReportedIds } } },
                {
                    $lookup: {
                        from: 'schedules',
                        localField: 'scheduleId',
                        foreignField: '_id',
                        as: 'schedule',
                    },
                },
                { $unwind: '$schedule' },
                {
                    $group: {
                        _id: '$schedule.chiHoiId',
                        totalReports: { $sum: 1 },
                        hasEvaluationCount: { $sum: { $cond: ['$hasEvaluation', 1, 0] } },
                        hasOpeningActivityCount: { $sum: { $cond: ['$hasOpeningActivity', 1, 0] } },
                    },
                },
            ]);

            const reportMap = new Map(reportStats.map(r => [r._id?.toString(), r]));

            // Gộp kết quả
            const data = scheduleStats.map(s => {
                const chiHoiId = s._id?.toString();
                const rStats = reportMap.get(chiHoiId) || { totalReports: 0, hasEvaluationCount: 0, hasOpeningActivityCount: 0 };

                return {
                    _id: s._id,
                    chiHoiName: s.chiHoi?.name || 'Không xác định',
                    totalSchedules: s.totalSchedules,
                    scheduled: s.scheduled,
                    reported: s.reported,
                    cancelled: s.cancelled,
                    totalReports: rStats.totalReports,
                    hasEvaluationCount: rStats.hasEvaluationCount,
                    hasOpeningActivityCount: rStats.hasOpeningActivityCount,
                    noEvaluationCount: rStats.totalReports - rStats.hasEvaluationCount,
                    noOpeningActivityCount: rStats.totalReports - rStats.hasOpeningActivityCount,
                    reportRate: s.totalSchedules > 0
                        ? Math.round((s.reported / s.totalSchedules) * 100)
                        : 0,
                };
            });

            data.sort((a, b) => b.totalSchedules - a.totalSchedules);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── (tiếp) Thống kê theo tuần/tháng/năm ────────────────────────────────────

router.get(
    '/summary',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const groupBy = (req.query.groupBy as string) || 'month'; // week | month | year
            const match: Record<string, unknown> = {};

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            let dateGroup: Record<string, unknown>;
            if (groupBy === 'week') {
                dateGroup = { year: { $isoWeekYear: '$startAt' }, week: { $isoWeek: '$startAt' } };
            } else if (groupBy === 'year') {
                dateGroup = { year: { $year: '$startAt' } };
            } else {
                dateGroup = { year: { $year: '$startAt' }, month: { $month: '$startAt' } };
            }

            const data = await Schedule.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: dateGroup,
                        total: { $sum: 1 },
                        scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } },
                        reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } },
                        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
                    },
                },
                { $sort: { '_id.year': 1, '_id.month': 1, '_id.week': 1 } },
            ]);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Ủy viên: Thống kê cá nhân tuần/tháng ──────────────────────────────────

router.get(
    '/my-stats',
    requireAuth,
    requireRole('uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const now = new Date();

            // Tuần hiện tại (Monday-based)
            const dayOfWeek = now.getDay() || 7; // Sunday = 7
            const weekStart = new Date(now);
            weekStart.setDate(now.getDate() - dayOfWeek + 1);
            weekStart.setHours(0, 0, 0, 0);
            const weekEnd = new Date(weekStart);
            weekEnd.setDate(weekStart.getDate() + 7);

            // Tháng hiện tại
            const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
            const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 1);

            const baseFilter = { uyVienId: req.user!.id };

            const [weekStats, monthStats] = await Promise.all([
                Schedule.aggregate([
                    { $match: { ...baseFilter, startAt: { $gte: weekStart, $lt: weekEnd } } },
                    {
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } },
                            reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } },
                            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
                        },
                    },
                ]),
                Schedule.aggregate([
                    { $match: { ...baseFilter, startAt: { $gte: monthStart, $lt: monthEnd } } },
                    {
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } },
                            reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } },
                            cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
                        },
                    },
                ]),
            ]);

            const defaultStats = { total: 0, scheduled: 0, reported: 0, cancelled: 0 };

            res.json({
                week: weekStats[0] ? { ...weekStats[0], _id: undefined } : defaultStats,
                month: monthStats[0] ? { ...monthStats[0], _id: undefined } : defaultStats,
            });
        } catch (err) {
            next(err);
        }
    },
);

// ─── Ủy viên: Thống kê theo chủ đề (của mình) ──────────────────────────────

router.get(
    '/my-stats/by-topic',
    requireAuth,
    requireRole('uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const match: Record<string, unknown> = { uyVienId: req.user!.id };

            if (from || to) {
                match.startAt = {};
                if (from) (match.startAt as Record<string, unknown>).$gte = from;
                if (to) (match.startAt as Record<string, unknown>).$lte = to;
            }

            const data = await Schedule.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: '$topicId',
                        total: { $sum: 1 },
                        scheduled: { $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] } },
                        reported: { $sum: { $cond: [{ $eq: ['$status', 'reported'] }, 1, 0] } },
                        cancelled: { $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] } },
                    },
                },
                { $lookup: { from: 'topics', localField: '_id', foreignField: '_id', as: 'topic' } },
                { $unwind: { path: '$topic', preserveNullAndEmptyArrays: true } },
                { $project: { _id: 1, topicName: '$topic.name', total: 1, scheduled: 1, reported: 1, cancelled: 1 } },
                { $sort: { total: -1 } },
            ]);

            res.json(data);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Admin: Thống kê báo cáo (lượng giá + sinh hoạt đầu giờ) ────────────────

router.get(
    '/reports',
    requireAuth,
    requireRole('admin'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);

            // Lọc report theo thời gian schedule
            const matchSchedule: Record<string, unknown> = {};
            if (from || to) {
                matchSchedule.startAt = {};
                if (from) (matchSchedule.startAt as Record<string, unknown>).$gte = from;
                if (to) (matchSchedule.startAt as Record<string, unknown>).$lte = to;
            }

            // Tìm scheduleIds trong khoảng thời gian
            let scheduleFilter: Record<string, unknown> = {};
            if (from || to) {
                const scheduleIds = await Schedule.find(matchSchedule).select('_id').lean();
                scheduleFilter = { scheduleId: { $in: scheduleIds.map(s => s._id) } };
            }

            const [stats] = await Report.aggregate([
                { $match: scheduleFilter },
                {
                    $group: {
                        _id: null,
                        totalReports: { $sum: 1 },
                        hasEvaluationCount: { $sum: { $cond: ['$hasEvaluation', 1, 0] } },
                        hasOpeningActivityCount: { $sum: { $cond: ['$hasOpeningActivity', 1, 0] } },
                        noEvaluationCount: { $sum: { $cond: ['$hasEvaluation', 0, 1] } },
                        noOpeningActivityCount: { $sum: { $cond: ['$hasOpeningActivity', 0, 1] } },
                    },
                },
            ]);

            const defaultStats = {
                totalReports: 0,
                hasEvaluationCount: 0,
                hasOpeningActivityCount: 0,
                noEvaluationCount: 0,
                noOpeningActivityCount: 0,
            };

            res.json(stats ? { ...stats, _id: undefined } : defaultStats);
        } catch (err) {
            next(err);
        }
    },
);

// ─── Ủy viên: Thống kê báo cáo cá nhân ─────────────────────────────────────

router.get(
    '/my-stats/reports',
    requireAuth,
    requireRole('uy_vien'),
    async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { from, to } = dateRangeSchema.parse(req.query);
            const matchFilter: Record<string, unknown> = { createdBy: req.user!.id };

            if (from || to) {
                matchFilter.createdAt = {};
                if (from) (matchFilter.createdAt as Record<string, unknown>).$gte = from;
                if (to) (matchFilter.createdAt as Record<string, unknown>).$lte = to;
            }

            const [stats] = await Report.aggregate([
                { $match: matchFilter },
                {
                    $group: {
                        _id: null,
                        totalReports: { $sum: 1 },
                        hasEvaluationCount: { $sum: { $cond: ['$hasEvaluation', 1, 0] } },
                        hasOpeningActivityCount: { $sum: { $cond: ['$hasOpeningActivity', 1, 0] } },
                        noEvaluationCount: { $sum: { $cond: ['$hasEvaluation', 0, 1] } },
                        noOpeningActivityCount: { $sum: { $cond: ['$hasOpeningActivity', 0, 1] } },
                    },
                },
            ]);

            const defaultStats = {
                totalReports: 0,
                hasEvaluationCount: 0,
                hasOpeningActivityCount: 0,
                noEvaluationCount: 0,
                noOpeningActivityCount: 0,
            };

            res.json(stats ? { ...stats, _id: undefined } : defaultStats);
        } catch (err) {
            next(err);
        }
    },
);

export { router as statisticsRouter };
