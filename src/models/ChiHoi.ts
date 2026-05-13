import { Schema, model, type Document, type Types } from 'mongoose';

export interface IChiHoi {
    _id: Types.ObjectId;
    name: string;
    description?: string;
    createdAt: Date;
    updatedAt: Date;
}

export type ChiHoiDocument = IChiHoi & Document;

const chiHoiSchema = new Schema<IChiHoi>(
    {
        name: { type: String, required: true, unique: true, trim: true },
        description: { type: String, trim: true },
    },
    { timestamps: true },
);

export const ChiHoi = model<IChiHoi>('ChiHoi', chiHoiSchema);
