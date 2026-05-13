// jobs/scheduler.ts
// Cron jobs: nhắc nhở lịch đào tạo và nhắc báo cáo.

import cron from 'node-cron';
import { Schedule } from '../models/Schedule.js';
import { Participation } from '../models/Participation.js';
import { createNotification } from '../services/notification.service.js';
import { getIO } from '../config/socket.js';

/**
 * Khởi động tất cả cron jobs.
 */
export function startScheduledJobs(): void {
    // ─── Job 1: Nhắc nhở lịch đào tạo trước 30 phút ─────────────────────────
    // Chạy mỗi phút, kiểm tra lịch sắp diễn ra trong 30 phút tới
    cron.schedule('* * * * *', async () => {
        try {
            await remindUpcomingSchedules();
        } catch (err) {
            console.error('[cron] Lỗi nhắc nhở lịch:', err);
        }
    });

    // ─── Job 2: Nhắc nhở báo cáo lúc 22:00 hàng ngày ────────────────────────
    // Chạy lúc 22:00 mỗi ngày
    cron.schedule('0 22 * * *', async () => {
        try {
            await remindReportSubmission();
        } catch (err) {
            console.error('[cron] Lỗi nhắc báo cáo:', err);
        }
    });

    console.log('[cron] Đã khởi động scheduled jobs');
}

/**
 * Nhắc nhở Ủy viên và TNV về lịch đào tạo sắp diễn ra (trong 29-30 phút tới).
 * Chạy mỗi phút, chỉ gửi cho lịch bắt đầu trong khoảng [now+29min, now+30min].
 */
async function remindUpcomingSchedules(): Promise<void> {
    const now = new Date();
    const from = new Date(now.getTime() + 29 * 60 * 1000);
    const to = new Date(now.getTime() + 30 * 60 * 1000);

    // Tìm lịch sắp diễn ra trong 30 phút
    const schedules = await Schedule.find({
        status: 'scheduled',
        startAt: { $gte: from, $lt: to },
    })
        .populate('topicId', 'name')
        .populate('lessonId', 'name')
        .lean();

    for (const schedule of schedules) {
        const topicName = (schedule.topicId as any)?.name || 'Chủ đề';
        const startTime = new Date(schedule.startAt).toLocaleTimeString('vi-VN', {
            hour: '2-digit',
            minute: '2-digit',
        });

        // Nhắc Ủy viên phụ trách
        await createNotification({
            recipientId: schedule.uyVienId.toString(),
            type: 'schedule_created',
            title: '⏰ Lịch đào tạo sắp bắt đầu',
            message: `Lịch "${topicName}" tại ${schedule.location} sẽ bắt đầu lúc ${startTime} (còn 30 phút)`,
            data: { scheduleId: schedule._id.toString() },
        });

        // Nhắc tất cả TNV đã đăng ký
        const participations = await Participation.find({
            scheduleId: schedule._id,
        }).lean();

        for (const p of participations) {
            await createNotification({
                recipientId: p.tnvId.toString(),
                type: 'schedule_created',
                title: '⏰ Lịch đào tạo sắp bắt đầu',
                message: `Lịch "${topicName}" tại ${schedule.location} sẽ bắt đầu lúc ${startTime} (còn 30 phút)`,
                data: { scheduleId: schedule._id.toString() },
            });
        }
    }
}

/**
 * Nhắc nhở Ủy viên nộp báo cáo lúc 22:00.
 * Tìm lịch đào tạo hôm nay có status = 'scheduled' (chưa báo cáo, chưa hủy).
 */
async function remindReportSubmission(): Promise<void> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
    const todayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    // Tìm lịch hôm nay đã qua giờ bắt đầu nhưng chưa báo cáo
    const schedules = await Schedule.find({
        status: 'scheduled',
        startAt: { $gte: todayStart, $lte: todayEnd },
        endAt: { $lte: now }, // Đã kết thúc
    })
        .populate('topicId', 'name')
        .lean();

    // Nhóm theo ủy viên
    const uyVienSchedules = new Map<string, typeof schedules>();

    for (const schedule of schedules) {
        const uyVienId = schedule.uyVienId.toString();
        if (!uyVienSchedules.has(uyVienId)) {
            uyVienSchedules.set(uyVienId, []);
        }
        uyVienSchedules.get(uyVienId)!.push(schedule);
    }

    // Gửi thông báo cho từng ủy viên
    for (const [uyVienId, scheduleList] of uyVienSchedules) {
        const count = scheduleList.length;
        const topicNames = scheduleList
            .map(s => (s.topicId as any)?.name || 'Chủ đề')
            .join(', ');

        await createNotification({
            recipientId: uyVienId,
            type: 'report_created',
            title: '📝 Nhắc nhở nộp báo cáo',
            message: `Bạn có ${count} lịch đào tạo hôm nay chưa nộp báo cáo: ${topicNames}. Vui lòng nộp báo cáo.`,
            data: {
                scheduleIds: scheduleList.map(s => s._id.toString()),
            },
        });
    }
}
