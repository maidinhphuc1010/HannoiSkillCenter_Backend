import { Schema, model, type Document, type Types } from 'mongoose';

export interface IGuide {
    _id: Types.ObjectId;
    fullName: string;
    phone?: string;
    email?: string;
    favoriteTopicIds: Types.ObjectId[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type GuideDocument = IGuide & Document;

const guideSchema = new Schema<IGuide>(
    {
        fullName: { type: String, required: true, trim: true },
        phone: { type: String, trim: true },
        email: { type: String, trim: true, lowercase: true },
        favoriteTopicIds: [{ type: Schema.Types.ObjectId, ref: 'Topic' }],
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true },
);

export const Guide = model<IGuide>('Guide', guideSchema);
