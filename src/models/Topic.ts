import { Schema, model, type Document, type Types } from 'mongoose';

export interface ITopic {
    _id: Types.ObjectId;
    name: string;
    description?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type TopicDocument = ITopic & Document;

const topicSchema = new Schema<ITopic>(
    {
        name: { type: String, required: true, unique: true, trim: true },
        description: { type: String, trim: true },
    },
    { timestamps: true },
);

export const Topic = model<ITopic>('Topic', topicSchema);
