import { Schema, model, type Document, type Types } from 'mongoose';

export interface ILesson {
    _id: Types.ObjectId;
    topicId: Types.ObjectId;
    name: string;
    description?: string;
    pdfUrl?: string;
    slideUrl?: string;
    externalLink?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type LessonDocument = ILesson & Document;

const lessonSchema = new Schema<ILesson>(
    {
        topicId: { type: Schema.Types.ObjectId, ref: 'Topic', required: true },
        name: { type: String, required: true, trim: true },
        description: { type: String, trim: true },
        pdfUrl: { type: String },
        slideUrl: { type: String },
        externalLink: { type: String },
    },
    { timestamps: true },
);

lessonSchema.index({ topicId: 1 });

export const Lesson = model<ILesson>('Lesson', lessonSchema);
