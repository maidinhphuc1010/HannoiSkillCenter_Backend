import { Schema, model, type Document, type Types } from 'mongoose';

export interface IReport {
    _id: Types.ObjectId;
    scheduleId: Types.ObjectId;
    createdBy: Types.ObjectId;
    images: string[];
    hasEvaluation: boolean;
    hasOpeningActivity: boolean;
    additionalNotes?: string;

    // Thông tin thực tế khi báo cáo (có thể khác với lịch ban đầu)
    actualStartAt?: Date;
    actualLocation?: string;
    actualAudience?: string;
    actualExpectedCount?: number;
    actualAttendeeCount?: number;
    actualTrainerName?: string;
    actualGuideName?: string;
    actualTopicName?: string;
    actualLessonName?: string;

    createdAt: Date;
}

export type ReportDocument = IReport & Document;

const reportSchema = new Schema<IReport>(
    {
        scheduleId: {
            type: Schema.Types.ObjectId,
            ref: 'Schedule',
            required: true,
            unique: true,
        },
        createdBy: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        images: {
            type: [String],
            required: true,
            validate: {
                validator: (arr: string[]) => arr.length >= 3 && arr.length <= 5,
                message: 'Báo cáo yêu cầu tối thiểu 3 và tối đa 5 ảnh',
            },
        },
        hasEvaluation: {
            type: Boolean,
            required: true,
        },
        hasOpeningActivity: {
            type: Boolean,
            required: true,
        },
        additionalNotes: {
            type: String,
            required: false,
            trim: true,
        },

        // Thông tin thực tế
        actualStartAt: { type: Date },
        actualLocation: { type: String, trim: true },
        actualAudience: { type: String, trim: true },
        actualExpectedCount: { type: Number },
        actualAttendeeCount: { type: Number },
        actualTrainerName: { type: String, trim: true },
        actualGuideName: { type: String, trim: true },
        actualTopicName: { type: String, trim: true },
        actualLessonName: { type: String, trim: true },

        createdAt: {
            type: Date,
            default: Date.now,
        },
    },
    {
        timestamps: false,
        toJSON: {
            transform(_doc, ret: Record<string, unknown>) {
                delete ret.__v;
                return ret;
            },
        },
    },
);

// Unique index on scheduleId (1-1 relationship with Schedule)
reportSchema.index({ scheduleId: 1 }, { unique: true });
// Index for querying reports by creator, sorted by newest first
reportSchema.index({ createdBy: 1, createdAt: -1 });

export const Report = model<IReport>('Report', reportSchema);
