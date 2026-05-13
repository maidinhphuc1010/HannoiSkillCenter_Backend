import mongoose, { Schema, Document, Types } from 'mongoose';

export type UserRole = 'admin' | 'uy_vien' | 'tnv';

export interface IUser {
    _id: Types.ObjectId;
    email: string;
    passwordHash?: string;
    fullName: string;
    role: UserRole;
    isActive: boolean;
    googleId?: string;
    chiHoiId?: Types.ObjectId;
    doiId?: Types.ObjectId;
    phone?: string;
    createdAt: Date;
    updatedAt: Date;
}

export interface IUserDocument extends Omit<IUser, '_id'>, Document { }

const userSchema = new Schema<IUserDocument>(
    {
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        passwordHash: {
            type: String,
            required: false,
        },
        fullName: {
            type: String,
            required: true,
            trim: true,
        },
        role: {
            type: String,
            required: true,
            enum: ['admin', 'uy_vien', 'tnv'],
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        googleId: {
            type: String,
            required: false,
            sparse: true,
            unique: true,
        },
        chiHoiId: {
            type: Schema.Types.ObjectId,
            ref: 'ChiHoi',
            required: false,
        },
        doiId: {
            type: Schema.Types.ObjectId,
            ref: 'Doi',
            required: false,
        },
        phone: {
            type: String,
            required: false,
            trim: true,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform(_doc, ret: Record<string, unknown>) {
                delete ret.passwordHash;
                delete ret.__v;
                return ret;
            },
        },
    },
);

// Compound index for role-based queries with active status filter
userSchema.index({ role: 1, isActive: 1 });

export const User = mongoose.model<IUserDocument>('User', userSchema);
