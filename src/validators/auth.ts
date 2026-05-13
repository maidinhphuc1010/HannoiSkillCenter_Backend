import { z } from 'zod';

export const loginSchema = z.object({
    email: z.string().email(),
    password: z.string().min(1),
});

export const registerSchema = z
    .object({
        email: z.string().email(),
        password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự'),
        fullName: z.string().min(1, 'Họ tên không được để trống'),
    })
    .strip();

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
