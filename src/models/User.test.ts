import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { User } from './User.js';

let mongoServer: MongoMemoryServer;

beforeAll(async () => {
    mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
});

afterEach(async () => {
    await User.deleteMany({});
});

afterAll(async () => {
    await mongoose.disconnect();
    await mongoServer.stop();
});

describe('User Model', () => {
    it('should create a user with required fields', async () => {
        const user = await User.create({
            email: 'Test@Example.COM',
            fullName: 'Nguyễn Văn A',
            role: 'tnv',
            passwordHash: 'hashed_password_123',
        });

        expect(user.email).toBe('test@example.com'); // lowercase
        expect(user.fullName).toBe('Nguyễn Văn A');
        expect(user.role).toBe('tnv');
        expect(user.isActive).toBe(true); // default
        expect(user.createdAt).toBeInstanceOf(Date);
        expect(user.updatedAt).toBeInstanceOf(Date);
    });

    it('should enforce unique email', async () => {
        await User.create({
            email: 'duplicate@example.com',
            fullName: 'User 1',
            role: 'tnv',
        });

        await expect(
            User.create({
                email: 'Duplicate@Example.com', // same email, different case
                fullName: 'User 2',
                role: 'tnv',
            }),
        ).rejects.toThrow();
    });

    it('should allow passwordHash to be optional (OAuth-only users)', async () => {
        const user = await User.create({
            email: 'oauth@example.com',
            fullName: 'OAuth User',
            role: 'tnv',
            googleId: 'google-id-123',
        });

        expect(user.passwordHash).toBeUndefined();
    });

    it('should enforce unique sparse googleId', async () => {
        await User.create({
            email: 'user1@example.com',
            fullName: 'User 1',
            role: 'tnv',
            googleId: 'same-google-id',
        });

        await expect(
            User.create({
                email: 'user2@example.com',
                fullName: 'User 2',
                role: 'tnv',
                googleId: 'same-google-id',
            }),
        ).rejects.toThrow();
    });

    it('should allow multiple users without googleId (sparse index)', async () => {
        const user1 = await User.create({
            email: 'no-google1@example.com',
            fullName: 'User 1',
            role: 'tnv',
        });

        const user2 = await User.create({
            email: 'no-google2@example.com',
            fullName: 'User 2',
            role: 'tnv',
        });

        expect(user1._id).toBeDefined();
        expect(user2._id).toBeDefined();
    });

    it('should remove passwordHash and __v from toJSON output', async () => {
        const user = await User.create({
            email: 'json@example.com',
            fullName: 'JSON User',
            role: 'admin',
            passwordHash: 'secret_hash',
        });

        const json = user.toJSON();
        expect(json).not.toHaveProperty('passwordHash');
        expect(json).not.toHaveProperty('__v');
        expect(json).toHaveProperty('email', 'json@example.com');
        expect(json).toHaveProperty('fullName', 'JSON User');
        expect(json).toHaveProperty('role', 'admin');
    });

    it('should only accept valid role values', async () => {
        await expect(
            User.create({
                email: 'badrole@example.com',
                fullName: 'Bad Role',
                role: 'superadmin' as any,
            }),
        ).rejects.toThrow();
    });

    it('should store chiHoiId and doiId as ObjectId references', async () => {
        const chiHoiId = new mongoose.Types.ObjectId();
        const doiId = new mongoose.Types.ObjectId();

        const user = await User.create({
            email: 'uyvien@example.com',
            fullName: 'Ủy viên Test',
            role: 'uy_vien',
            passwordHash: 'hash123',
            chiHoiId,
            doiId,
        });

        expect(user.chiHoiId?.toString()).toBe(chiHoiId.toString());
        expect(user.doiId?.toString()).toBe(doiId.toString());
    });

    it('should have compound index { role: 1, isActive: 1 }', () => {
        const indexes = User.schema.indexes();
        const compoundIndex = indexes.find(
            ([fields]) =>
                fields &&
                'role' in fields &&
                'isActive' in fields &&
                fields.role === 1 &&
                fields.isActive === 1,
        );
        expect(compoundIndex).toBeDefined();
    });
});
