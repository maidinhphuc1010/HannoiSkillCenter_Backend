import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRefreshToken {
    _id: Types.ObjectId;
    userId: Types.ObjectId;
    tokenHash: string;
    expiresAt: Date;
    revokedAt?: Date;
    replacedBy?: Types.ObjectId;
    userAgent?: string;
    ip?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface IRefreshTokenDocument extends Omit<IRefreshToken, '_id'>, Document { }

const refreshTokenSchema = new Schema<IRefreshTokenDocument>(
    {
        userId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        tokenHash: {
            type: String,
            required: true,
            unique: true,
        },
        expiresAt: {
            type: Date,
            required: true,
        },
        revokedAt: {
            type: Date,
            required: false,
        },
        replacedBy: {
            type: Schema.Types.ObjectId,
            ref: 'RefreshToken',
            required: false,
        },
        userAgent: {
            type: String,
            required: false,
        },
        ip: {
            type: String,
            required: false,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform(_doc, ret: Record<string, unknown>) {
                delete ret.__v;
                return ret;
            },
        },
    },
);

// Index for querying tokens by user
refreshTokenSchema.index({ userId: 1 });

// TTL index: MongoDB automatically removes documents when expiresAt is reached
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshToken = mongoose.model<IRefreshTokenDocument>('RefreshToken', refreshTokenSchema);
