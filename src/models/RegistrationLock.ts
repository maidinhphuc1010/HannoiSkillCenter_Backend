import { Schema, model, type Document, type Types } from 'mongoose';

export interface IRegistrationLock {
    _id: Types.ObjectId;
    reason: string;
    lockedFrom: Date;
    lockedUntil: Date;
    isManuallyUnlocked: boolean;
    unlockedBy?: Types.ObjectId;
    unlockedAt?: Date;
    createdBy: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export type RegistrationLockDocument = IRegistrationLock & Document;

const registrationLockSchema = new Schema<IRegistrationLock>(
    {
        reason: { type: String, required: true, trim: true },
        lockedFrom: { type: Date, required: true },
        lockedUntil: { type: Date, required: true },
        isManuallyUnlocked: { type: Boolean, default: false },
        unlockedBy: { type: Schema.Types.ObjectId, ref: 'User' },
        unlockedAt: { type: Date },
        createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    },
    { timestamps: true },
);

// Index để query lock đang active
registrationLockSchema.index({ lockedFrom: 1, lockedUntil: 1, isManuallyUnlocked: 1 });

export const RegistrationLock = model<IRegistrationLock>('RegistrationLock', registrationLockSchema);
