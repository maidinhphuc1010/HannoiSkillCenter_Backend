import { Schema, model, type Document, type Types } from 'mongoose';
import { HttpError } from '../utils/HttpError.js';

/**
 * Hành động thay đổi lịch.
 */
export type ChangeLogAction = 'edit' | 'cancel';

/**
 * Interface mô tả document ScheduleChangeLog (append-only).
 * _Requirements: 8.1, 8.2_
 */
export interface IScheduleChangeLog extends Document {
    scheduleId: Types.ObjectId;
    changedBy: Types.ObjectId;
    changedAt: Date;
    action: ChangeLogAction;
    before: Record<string, unknown>;
    after: Record<string, unknown>;
    reason: string;
}

const scheduleChangeLogSchema = new Schema<IScheduleChangeLog>(
    {
        scheduleId: { type: Schema.Types.ObjectId, ref: 'Schedule', required: true },
        changedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        changedAt: { type: Date, default: Date.now },
        action: { type: String, enum: ['edit', 'cancel'], required: true },
        before: { type: Schema.Types.Mixed, required: true },
        after: { type: Schema.Types.Mixed, required: true },
        reason: { type: String, required: true, minlength: 10 },
    },
    { timestamps: false }, // append-only, chỉ dùng changedAt
);

// Index cho truy vấn lịch sử theo schedule
scheduleChangeLogSchema.index({ scheduleId: 1, changedAt: 1 });

/**
 * Thông điệp lỗi khi cố gắng sửa đổi hoặc xóa ScheduleChangeLog.
 */
const IMMUTABLE_MESSAGE = 'ScheduleChangeLog không thể sửa đổi hoặc xóa';

/**
 * Pre-hooks chặn mọi thao tác update/delete trên ScheduleChangeLog.
 * Đảm bảo tính append-only của bảng ghi lịch sử.
 * _Requirements: 8.2_
 */
scheduleChangeLogSchema.pre('updateOne', function () {
    throw new HttpError(500, 'CHANGELOG_IMMUTABLE', IMMUTABLE_MESSAGE);
});

scheduleChangeLogSchema.pre('findOneAndUpdate', function () {
    throw new HttpError(500, 'CHANGELOG_IMMUTABLE', IMMUTABLE_MESSAGE);
});

scheduleChangeLogSchema.pre('deleteOne', function () {
    throw new HttpError(500, 'CHANGELOG_IMMUTABLE', IMMUTABLE_MESSAGE);
});

scheduleChangeLogSchema.pre('findOneAndDelete', function () {
    throw new HttpError(500, 'CHANGELOG_IMMUTABLE', IMMUTABLE_MESSAGE);
});

export const ScheduleChangeLog = model<IScheduleChangeLog>(
    'ScheduleChangeLog',
    scheduleChangeLogSchema,
);
