import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { Schedule } from './Schedule.js';
import { ScheduleChangeLog } from './ScheduleChangeLog.js';
import { HttpError } from '../utils/HttpError.js';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

afterEach(async () => {
    await Schedule.deleteMany({});
    await ScheduleChangeLog.deleteMany({});
});

describe('Schedule model', () => {
    it('should create a schedule with default status "scheduled"', async () => {
        const schedule = await Schedule.create({
            topicId: new mongoose.Types.ObjectId(),
            lessonId: new mongoose.Types.ObjectId(),
            trainerId: new mongoose.Types.ObjectId(),
            guideId: new mongoose.Types.ObjectId(),
            startAt: new Date('2025-01-10T08:00:00Z'),
            endAt: new Date('2025-01-10T10:00:00Z'),
            audience: 'TNV mới',
            expectedCount: 20,
            location: 'Phòng A1',
            uyVienId: new mongoose.Types.ObjectId(),
            createdBy: new mongoose.Types.ObjectId(),
        });

        expect(schedule.status).toBe('scheduled');
        expect(schedule.createdAt).toBeDefined();
        expect(schedule.updatedAt).toBeDefined();
    });

    it('should reject expectedCount less than 1', async () => {
        await expect(
            Schedule.create({
                topicId: new mongoose.Types.ObjectId(),
                lessonId: new mongoose.Types.ObjectId(),
                trainerId: new mongoose.Types.ObjectId(),
                guideId: new mongoose.Types.ObjectId(),
                startAt: new Date('2025-01-10T08:00:00Z'),
                endAt: new Date('2025-01-10T10:00:00Z'),
                audience: 'TNV mới',
                expectedCount: 0,
                location: 'Phòng A1',
                uyVienId: new mongoose.Types.ObjectId(),
                createdBy: new mongoose.Types.ObjectId(),
            }),
        ).rejects.toThrow();
    });

    it('should have correct indexes defined', () => {
        const indexes = Schedule.schema.indexes();
        const indexKeys = indexes.map(([fields]) => fields);

        expect(indexKeys).toContainEqual({ startAt: 1 });
        expect(indexKeys).toContainEqual({ uyVienId: 1, startAt: 1 });
        expect(indexKeys).toContainEqual({ status: 1 });
        expect(indexKeys).toContainEqual({ chiHoiId: 1 });
    });
});

describe('ScheduleChangeLog model', () => {
    it('should create a changelog entry', async () => {
        const log = await ScheduleChangeLog.create({
            scheduleId: new mongoose.Types.ObjectId(),
            changedBy: new mongoose.Types.ObjectId(),
            action: 'edit',
            before: { status: 'scheduled', location: 'Phòng A' },
            after: { status: 'scheduled', location: 'Phòng B' },
            reason: 'Thay đổi phòng học do phòng cũ bận',
        });

        expect(log.changedAt).toBeDefined();
        expect(log.action).toBe('edit');
    });

    it('should reject reason shorter than 10 characters', async () => {
        await expect(
            ScheduleChangeLog.create({
                scheduleId: new mongoose.Types.ObjectId(),
                changedBy: new mongoose.Types.ObjectId(),
                action: 'edit',
                before: { status: 'scheduled' },
                after: { status: 'scheduled' },
                reason: 'ngắn',
            }),
        ).rejects.toThrow();
    });

    it('should have correct index defined', () => {
        const indexes = ScheduleChangeLog.schema.indexes();
        const indexKeys = indexes.map(([fields]) => fields);

        expect(indexKeys).toContainEqual({ scheduleId: 1, changedAt: 1 });
    });

    it('should throw HttpError on updateOne (append-only)', async () => {
        const log = await ScheduleChangeLog.create({
            scheduleId: new mongoose.Types.ObjectId(),
            changedBy: new mongoose.Types.ObjectId(),
            action: 'cancel',
            before: { status: 'scheduled' },
            after: { status: 'cancelled' },
            reason: 'Hủy lịch do thời tiết xấu',
        });

        try {
            await ScheduleChangeLog.updateOne(
                { _id: log._id },
                { $set: { reason: 'Lý do mới' } },
            );
            expect.fail('Should have thrown');
        } catch (err) {
            expect(err).toBeInstanceOf(HttpError);
            expect((err as HttpError).status).toBe(500);
            expect((err as HttpError).code).toBe('CHANGELOG_IMMUTABLE');
        }
    });

    it('should throw HttpError on findOneAndUpdate (append-only)', async () => {
        const log = await ScheduleChangeLog.create({
            scheduleId: new mongoose.Types.ObjectId(),
            changedBy: new mongoose.Types.ObjectId(),
            action: 'edit',
            before: { location: 'A' },
            after: { location: 'B' },
            reason: 'Thay đổi địa điểm buổi đào tạo',
        });

        try {
            await ScheduleChangeLog.findOneAndUpdate(
                { _id: log._id },
                { $set: { reason: 'Lý do mới' } },
            );
            expect.fail('Should have thrown');
        } catch (err) {
            expect(err).toBeInstanceOf(HttpError);
            expect((err as HttpError).code).toBe('CHANGELOG_IMMUTABLE');
        }
    });

    it('should throw HttpError on deleteOne (append-only)', async () => {
        const log = await ScheduleChangeLog.create({
            scheduleId: new mongoose.Types.ObjectId(),
            changedBy: new mongoose.Types.ObjectId(),
            action: 'cancel',
            before: { status: 'scheduled' },
            after: { status: 'cancelled' },
            reason: 'Hủy lịch vì lý do cá nhân',
        });

        try {
            await ScheduleChangeLog.deleteOne({ _id: log._id });
            expect.fail('Should have thrown');
        } catch (err) {
            expect(err).toBeInstanceOf(HttpError);
            expect((err as HttpError).code).toBe('CHANGELOG_IMMUTABLE');
        }
    });

    it('should throw HttpError on findOneAndDelete (append-only)', async () => {
        const log = await ScheduleChangeLog.create({
            scheduleId: new mongoose.Types.ObjectId(),
            changedBy: new mongoose.Types.ObjectId(),
            action: 'edit',
            before: { audience: 'TNV cũ' },
            after: { audience: 'TNV mới' },
            reason: 'Thay đổi đối tượng tham gia',
        });

        try {
            await ScheduleChangeLog.findOneAndDelete({ _id: log._id });
            expect.fail('Should have thrown');
        } catch (err) {
            expect(err).toBeInstanceOf(HttpError);
            expect((err as HttpError).code).toBe('CHANGELOG_IMMUTABLE');
        }
    });
});
