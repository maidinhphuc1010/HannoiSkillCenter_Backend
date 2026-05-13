import { Schema, model, type Document, type Types } from 'mongoose';

export interface IParticipation {
    _id: Types.ObjectId;
    scheduleId: Types.ObjectId;
    tnvId: Types.ObjectId;
    registeredAt: Date;
}

export type ParticipationDocument = IParticipation & Document;

const participationSchema = new Schema<IParticipation>(
    {
        scheduleId: {
            type: Schema.Types.ObjectId,
            ref: 'Schedule',
            required: true,
        },
        tnvId: {
            type: Schema.Types.ObjectId,
            ref: 'User',
            required: true,
        },
        registeredAt: {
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

// Compound unique index: a TNV can only register once per schedule
participationSchema.index({ scheduleId: 1, tnvId: 1 }, { unique: true });
// Index for querying all participations by a specific TNV
participationSchema.index({ tnvId: 1 });

export const Participation = model<IParticipation>('Participation', participationSchema);
