// routes/notifications.ts
// API xem và quản lý thông báo

import { Router } from 'express';
import type { Request, Response, NextFunction } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { Notification } from '../models/Notification.js';
import { HttpError } from '../utils/HttpError.js';
import { paginationSchema } from '../validators/common.js';

const router = Router();
router.use(requireAuth);

// GET /api/v1/notifications — Lấy danh sách thông báo của user hiện tại
router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const { page, limit } = paginationSchema.parse(req.query);
        const filter: Record<string, unknown> = { recipientId: req.user!.id };

        // Lọc theo trạng thái đọc
        if (req.query.isRead !== undefined) {
            filter.isRead = req.query.isRead === 'true';
        }

        const [data, total, unreadCount] = await Promise.all([
            Notification.find(filter)
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit)
                .lean(),
            Notification.countDocuments(filter),
            Notification.countDocuments({ recipientId: req.user!.id, isRead: false }),
        ]);

        res.json({ data, total, page, limit, totalPages: Math.ceil(total / limit), unreadCount });
    } catch (err) {
        next(err);
    }
});

// GET /api/v1/notifications/unread-count — Đếm số thông báo chưa đọc
router.get('/unread-count', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const count = await Notification.countDocuments({
            recipientId: req.user!.id,
            isRead: false,
        });
        res.json({ unreadCount: count });
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/notifications/:id/read — Đánh dấu 1 thông báo đã đọc
router.patch('/:id/read', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const notification = await Notification.findOneAndUpdate(
            { _id: req.params.id, recipientId: req.user!.id },
            { $set: { isRead: true } },
            { new: true },
        );

        if (!notification) {
            throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy thông báo');
        }

        res.json(notification.toJSON());
    } catch (err) {
        next(err);
    }
});

// PATCH /api/v1/notifications/read-all — Đánh dấu tất cả đã đọc
router.patch('/read-all', async (req: Request, res: Response, next: NextFunction) => {
    try {
        await Notification.updateMany(
            { recipientId: req.user!.id, isRead: false },
            { $set: { isRead: true } },
        );

        res.json({ message: 'Đã đánh dấu tất cả đã đọc' });
    } catch (err) {
        next(err);
    }
});

// DELETE /api/v1/notifications/:id — Xóa 1 thông báo
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
        const result = await Notification.findOneAndDelete({
            _id: req.params.id,
            recipientId: req.user!.id,
        });

        if (!result) {
            throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy thông báo');
        }

        res.json({ message: 'Đã xóa thông báo' });
    } catch (err) {
        next(err);
    }
});

export { router as notificationsRouter };
