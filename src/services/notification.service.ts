// services/notification.service.ts
// Service tạo thông báo + emit realtime cho recipient.

import { Notification, type NotificationType } from '../models/Notification.js';
import { User } from '../models/User.js';
import { getIO } from '../config/socket.js';

interface CreateNotificationParams {
    recipientId: string;
    type: NotificationType;
    title: string;
    message: string;
    data?: Record<string, unknown>;
}

/**
 * Tạo thông báo và emit realtime cho recipient.
 */
export async function createNotification(params: CreateNotificationParams) {
    const notification = await Notification.create(params);

    // Emit realtime
    try {
        const io = getIO();
        io.to(`user:${params.recipientId}`).emit('notification:new', notification.toJSON());
    } catch {
        // Socket.IO chưa khởi tạo (test environment) — bỏ qua
    }

    return notification;
}

/**
 * Tạo thông báo cho TẤT CẢ admin.
 */
export async function notifyAllAdmins(params: Omit<CreateNotificationParams, 'recipientId'>) {
    const admins = await User.find({ role: 'admin', isActive: true }).select('_id').lean();

    const notifications = await Promise.all(
        admins.map(admin =>
            createNotification({ ...params, recipientId: admin._id.toString() }),
        ),
    );

    return notifications;
}

/**
 * Thông báo cho admin khi có lịch mới.
 */
export async function notifyScheduleCreated(schedule: any, creatorName: string) {
    await notifyAllAdmins({
        type: 'schedule_created',
        title: 'Lịch đào tạo mới',
        message: `${creatorName} đã đăng ký lịch đào tạo mới tại ${schedule.location}`,
        data: { scheduleId: schedule._id?.toString() },
    });
}

/**
 * Thông báo cho admin khi lịch được cập nhật.
 */
export async function notifyScheduleUpdated(schedule: any, updaterName: string) {
    await notifyAllAdmins({
        type: 'schedule_updated',
        title: 'Lịch đào tạo được cập nhật',
        message: `${updaterName} đã cập nhật lịch đào tạo tại ${schedule.location}`,
        data: { scheduleId: schedule._id?.toString() },
    });
}

/**
 * Thông báo cho admin khi lịch bị hủy.
 */
export async function notifyScheduleCancelled(schedule: any, cancellerName: string) {
    await notifyAllAdmins({
        type: 'schedule_cancelled',
        title: 'Lịch đào tạo bị hủy',
        message: `${cancellerName} đã hủy lịch đào tạo tại ${schedule.location}`,
        data: { scheduleId: schedule._id?.toString() },
    });
}

/**
 * Thông báo cho admin khi có báo cáo mới.
 */
export async function notifyReportCreated(report: any, reporterName: string) {
    await notifyAllAdmins({
        type: 'report_created',
        title: 'Báo cáo mới',
        message: `${reporterName} đã nộp báo cáo lịch đào tạo`,
        data: { reportId: report._id?.toString(), scheduleId: report.scheduleId?.toString() },
    });
}

/**
 * Thông báo cho ủy viên khi TNV đăng ký lịch.
 */
export async function notifyParticipationRegistered(
    uyVienId: string,
    tnvName: string,
    scheduleId: string,
) {
    await createNotification({
        recipientId: uyVienId,
        type: 'participation_registered',
        title: 'TNV đăng ký tham gia',
        message: `${tnvName} đã đăng ký tham gia lịch đào tạo của bạn`,
        data: { scheduleId },
    });
}

/**
 * Thông báo cho ủy viên khi TNV hủy đăng ký.
 */
export async function notifyParticipationCancelled(
    uyVienId: string,
    tnvName: string,
    scheduleId: string,
) {
    await createNotification({
        recipientId: uyVienId,
        type: 'participation_cancelled',
        title: 'TNV hủy đăng ký',
        message: `${tnvName} đã hủy đăng ký lịch đào tạo của bạn`,
        data: { scheduleId },
    });
}

/**
 * Thông báo cho admin khi có TNV mới đăng ký tài khoản.
 */
export async function notifyNewUserRegistered(userName: string, email: string) {
    await notifyAllAdmins({
        type: 'user_registered',
        title: 'Tài khoản mới',
        message: `${userName} (${email}) đã đăng ký tài khoản TNV`,
        data: { email },
    });
}
