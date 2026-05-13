import { z } from 'zod';

export const createUyVienSchema = z.object({
    email: z.string().email('Email không hợp lệ'),
    password: z.string().min(8, 'Mật khẩu phải có ít nhất 8 ký tự'),
    fullName: z.string().min(1, 'Họ tên không được để trống'),
    chiHoiId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Chi hội ID không hợp lệ').optional(),
    doiId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Đội ID không hợp lệ').optional(),
    phone: z.string().optional(),
}).strip();

export const updateUyVienSchema = z.object({
    fullName: z.string().min(1).optional(),
    chiHoiId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    doiId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    phone: z.string().optional(),
    isActive: z.boolean().optional(),
}).strip();

export type CreateUyVienInput = z.infer<typeof createUyVienSchema>;
export type UpdateUyVienInput = z.infer<typeof updateUyVienSchema>;
