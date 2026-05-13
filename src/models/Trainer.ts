import { Schema, model, type Document, type Types } from 'mongoose';

export interface ITrainer {
    _id: Types.ObjectId;
    fullName: string;
    phone?: string;
    email?: string;
    favoriteTopicIds: Types.ObjectId[];
    isActive: boolean;
    createdAt: Date;
    updatedAt: Date;
}

export type TrainerDocument = ITrainer & Document;

const trainerSchema = new Schema<ITrainer>(
    {
        fullName: { type: String, required: true, trim: true },
        phone: { type: String, trim: true },
        email: { type: String, trim: true, lowercase: true },
        favoriteTopicIds: [{ type: Schema.Types.ObjectId, ref: 'Topic' }],
        isActive: { type: Boolean, default: true },
    },
    { timestamps: true },
);

export const Trainer = model<ITrainer>('Trainer', trainerSchema);
