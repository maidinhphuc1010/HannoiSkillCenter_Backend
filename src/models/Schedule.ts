import { Schema, model, type Document, type Types } from 'mongoose';

/**
 * Trạng thái lịch đào tạo.
 */
export type ScheduleStatus = 'scheduled' | 'cancelled' | 'reported';

/**
 * Interface mô tả document Schedule.
 * _Requirements: 7.1, 8.1_
 */
export interface ISchedule extends Document {
    topicId: Types.ObjectId;
    lessonId: Types.ObjectId;
    trainerId: Types.ObjectId;
    guideId: Types.ObjectId;
    startAt: Date;
    endAt?: Date;
    audience: string;
    expectedCount: number;
    location: string;
    chiHoiId?: Types.ObjectId;
    uyVienId: Types.ObjectId;
    createdBy: Types.ObjectId;
    status: ScheduleStatus;
    createdAt: Date;
    updatedAt: Date;
}

const scheduleSchema = new Schema<ISchedule>(
    {
        topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true },
        lessonId: { type: Schema.Types.ObjectId, ref: 'Lesson', required: true },
        trainerId: { type: Schema.Types.ObjectId, ref: 'Trainer', required: true },
        guideId: { type: Schema.Types.ObjectId, ref: 'Guide', required: true },
        startAt: { type: Date, required: true },
        endAt: { type: Date, required: false },
        audience: { type: String, required: true },
        expectedCount: { type: Number, required: true, min: 1 },
        location: { type: String, required: true },
        chiHoiId: { type: Schema.Types.ObjectId, ref: 'ChiHoi', default: undefined },
        uyVienId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        status: {
            type: String,
            enum: ['scheduled', 'cancelled', 'reported'],
            default: 'scheduled',
        },
    },
    { timestamps: true },
);

// Indexes theo design document
scheduleSchema.index({ startAt: 1 });
scheduleSchema.index({ uyVienId: 1, startAt: 1 });
scheduleSchema.index({ status: 1 });
scheduleSchema.index({ chiHoiId: 1 });

export const Schedule = model<ISchedule>('Schedule', scheduleSchema);
