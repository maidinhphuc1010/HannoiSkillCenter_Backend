import { Schema, model, type Document, type Types } from 'mongoose';

export interface IDoi {
    _id: Types.ObjectId;
    name: string;
    chiHoiId: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type DoiDocument = IDoi & Document;

const doiSchema = new Schema<IDoi>(
    {
        name: { type: String, required: true, trim: true },
        chiHoiId: { type: Schema.Types.ObjectId, ref: 'ChiHoi', required: true },
    },
    { timestamps: true },
);

doiSchema.index({ chiHoiId: 1, name: 1 }, { unique: true });

export const Doi = model<IDoi>('Doi', doiSchema);
