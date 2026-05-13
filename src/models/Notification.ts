import { Schema, model, type Document, type Types } from 'mongoose';

export type NotificationType =
    | 'schedule_created'
    | 'schedule_updated'
    | 'schedule_cancelled'
    | 'report_created'
    | 'participation_registered'
    | 'participation_cancelled'
    | 'user_registered';

export interface INotification {
    _id: Types.ObjectId;
    recipientId: Types.ObjectId;
    type: NotificationType;
    title: string;
    message: string;
    data?: Record<string, unknown>;
    isRead: boolean;
    createdAt: Date;
}

export type NotificationDocument = INotification & Document;

const notificationSchema = new Schema<INotification>(
    {
        recipientId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        type: {
            type: String,
            enum: [
                'schedule_created',
                'schedule_updated',
                'schedule_cancelled',
                'report_created',
                'participation_registered',
                'participation_cancelled',
                'user_registered',
            ],
            required: true,
        },
        title: { type: String, required: true },
        message: { type: String, required: true },
        data: { type: Schema.Types.Mixed, default: null },
        isRead: { type: Boolean, default: false },
    },
    { timestamps: { createdAt: true, updatedAt: false } },
);

// Index: lấy thông báo theo người nhận, mới nhất trước
notificationSchema.index({ recipientId: 1, createdAt: -1 });
// Index: đếm chưa đọc
notificationSchema.index({ recipientId: 1, isRead: 1 });

export const Notification = model<INotification>('Notification', notificationSchema);
