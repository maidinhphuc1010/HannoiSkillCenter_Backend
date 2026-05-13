// routes/export.ts
// Xuất Excel và PDF
// _Requirements: 14.4, 14.5, 14.6_

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/rbac.js';
import { Schedule } from '../models/Schedule.js';
import { dateRangeSchema } from '../validators/common.js';

const router = Router();
router.use(requireAuth, requireRole('admin'));

// ─── Export Excel ────────────────────────────────────────────────────────────

router.get('/excel', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { from, to } = dateRangeSchema.parse(req.query);
        const match: Record<string, unknown> = {};

        if (from || to) {
            match.startAt = {};
            if (from) (match.startAt as Record<string, unknown>).$gte = from;
            if (to) (match.startAt as Record<string, unknown>).$lte = to;
        }

        const schedules = await Schedule.find(match)
            .populate('topicId', 'name')
            .populate('lessonId', 'name')
            .populate('trainerId', 'fullName')
            .populate('guideId', 'fullName')
            .populate('uyVienId', 'fullName')
            .populate('chiHoiId', 'name')
            .sort({ startAt: 1 })
            .lean();

        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Volunteer Training System';
        workbook.created = new Date();

        const sheet = workbook.addWorksheet('Lịch đào tạo');

        sheet.columns = [
            { header: 'STT', key: 'stt', width: 6 },
            { header: 'Chủ đề', key: 'topic', width: 25 },
            { header: 'Bài giảng', key: 'lesson', width: 25 },
            { header: 'HLV', key: 'trainer', width: 20 },
            { header: 'HDV', key: 'guide', width: 20 },
            { header: 'Ủy viên', key: 'uyVien', width: 20 },
            { header: 'Chi hội', key: 'chiHoi', width: 20 },
            { header: 'Thời gian bắt đầu', key: 'startAt', width: 20 },
            { header: 'Thời gian kết thúc', key: 'endAt', width: 20 },
            { header: 'Địa điểm', key: 'location', width: 25 },
            { header: 'Đối tượng', key: 'audience', width: 20 },
            { header: 'SL dự kiến', key: 'expectedCount', width: 12 },
            { header: 'Trạng thái', key: 'status', width: 15 },
        ];

        // Style header
        sheet.getRow(1).font = { bold: true };

        schedules.forEach((s, idx) => {
            sheet.addRow({
                stt: idx + 1,
                topic: (s.topicId as any)?.name || '',
                lesson: (s.lessonId as any)?.name || '',
                trainer: (s.trainerId as any)?.fullName || '',
                guide: (s.guideId as any)?.fullName || '',
                uyVien: (s.uyVienId as any)?.fullName || '',
                chiHoi: (s.chiHoiId as any)?.name || '',
                startAt: s.startAt,
                endAt: s.endAt,
                location: s.location,
                audience: s.audience,
                expectedCount: s.expectedCount,
                status: s.status === 'scheduled' ? 'Đã lên lịch' : s.status === 'reported' ? 'Đã báo cáo' : 'Đã hủy',
            });
        });

        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.setHeader('Content-Disposition', 'attachment; filename=lich-dao-tao.xlsx');

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        next(err);
    }
});

// ─── Export PDF ──────────────────────────────────────────────────────────────

router.get('/pdf', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { from, to } = dateRangeSchema.parse(req.query);
        const match: Record<string, unknown> = {};

        if (from || to) {
            match.startAt = {};
            if (from) (match.startAt as Record<string, unknown>).$gte = from;
            if (to) (match.startAt as Record<string, unknown>).$lte = to;
        }

        const schedules = await Schedule.find(match)
            .populate('topicId', 'name')
            .populate('lessonId', 'name')
            .populate('trainerId', 'fullName')
            .populate('guideId', 'fullName')
            .populate('uyVienId', 'fullName')
            .sort({ startAt: 1 })
            .lean();

        const doc = new PDFDocument({ margin: 30, size: 'A4', layout: 'landscape' });

        res.setHeader('Content-Type', 'application/pdf');
        res.setHeader('Content-Disposition', 'attachment; filename=lich-dao-tao.pdf');
        doc.pipe(res);

        // Title
        doc.fontSize(16).text('BÁO CÁO LỊCH ĐÀO TẠO', { align: 'center' });
        doc.moveDown();

        if (from || to) {
            const fromStr = from ? from.toLocaleDateString('vi-VN') : '...';
            const toStr = to ? to.toLocaleDateString('vi-VN') : '...';
            doc.fontSize(10).text(`Từ ${fromStr} đến ${toStr}`, { align: 'center' });
            doc.moveDown();
        }

        doc.fontSize(10).text(`Tổng số: ${schedules.length} buổi`, { align: 'left' });
        doc.moveDown();

        // Table content
        schedules.forEach((s, idx) => {
            const statusText = s.status === 'scheduled' ? 'Đã lên lịch' : s.status === 'reported' ? 'Đã báo cáo' : 'Đã hủy';
            const startStr = new Date(s.startAt).toLocaleString('vi-VN');
            const line = `${idx + 1}. [${statusText}] ${(s.topicId as any)?.name || ''} - ${(s.lessonId as any)?.name || ''} | HLV: ${(s.trainerId as any)?.fullName || ''} | ${startStr} | ${s.location}`;
            doc.fontSize(9).text(line);
            doc.moveDown(0.3);

            // Add new page if needed
            if (doc.y > 500) {
                doc.addPage();
            }
        });

        if (schedules.length === 0) {
            doc.fontSize(10).text('Không có dữ liệu trong khoảng thời gian yêu cầu.');
        }

        doc.end();
    } catch (err) {
        next(err);
    }
});

export { router as exportRouter };
