import { describe, it, expect } from 'vitest';
import { loginSchema, registerSchema } from './auth.js';

describe('loginSchema', () => {
    it('accepts valid email and password', () => {
        const result = loginSchema.safeParse({ email: 'user@example.com', password: 'abc' });
        expect(result.success).toBe(true);
    });

    it('rejects invalid email', () => {
        const result = loginSchema.safeParse({ email: 'not-an-email', password: 'abc' });
        expect(result.success).toBe(false);
    });

    it('rejects empty password', () => {
        const result = loginSchema.safeParse({ email: 'user@example.com', password: '' });
        expect(result.success).toBe(false);
    });
});

describe('registerSchema', () => {
    it('accepts valid registration data', () => {
        const result = registerSchema.safeParse({
            email: 'new@example.com',
            password: '12345678',
            fullName: 'Nguyễn Văn A',
        });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data).toEqual({
                email: 'new@example.com',
                password: '12345678',
                fullName: 'Nguyễn Văn A',
            });
        }
    });

    it('rejects password shorter than 8 characters', () => {
        const result = registerSchema.safeParse({
            email: 'new@example.com',
            password: '1234567',
            fullName: 'Nguyễn Văn A',
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            const pwdError = result.error.issues.find((i) => i.path.includes('password'));
            expect(pwdError?.message).toBe('Mật khẩu phải có ít nhất 8 ký tự');
        }
    });

    it('rejects empty fullName', () => {
        const result = registerSchema.safeParse({
            email: 'new@example.com',
            password: '12345678',
            fullName: '',
        });
        expect(result.success).toBe(false);
        if (!result.success) {
            const nameError = result.error.issues.find((i) => i.path.includes('fullName'));
            expect(nameError?.message).toBe('Họ tên không được để trống');
        }
    });

    it('strips the role field if provided (R1.9 protection)', () => {
        const result = registerSchema.safeParse({
            email: 'new@example.com',
            password: '12345678',
            fullName: 'Nguyễn Văn A',
            role: 'admin',
        });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(result.data).not.toHaveProperty('role');
        }
    });

    it('strips any extra fields', () => {
        const result = registerSchema.safeParse({
            email: 'new@example.com',
            password: '12345678',
            fullName: 'Nguyễn Văn A',
            isActive: true,
            chiHoiId: '123',
        });
        expect(result.success).toBe(true);
        if (result.success) {
            expect(Object.keys(result.data)).toEqual(['email', 'password', 'fullName']);
        }
    });

    it('rejects invalid email', () => {
        const result = registerSchema.safeParse({
            email: 'bad-email',
            password: '12345678',
            fullName: 'Nguyễn Văn A',
        });
        expect(result.success).toBe(false);
    });
});
