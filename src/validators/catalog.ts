import { z } from 'zod';

// --- Trainer (HLV) ---
export const createTrainerSchema = z.object({
    fullName: z.string().min(1, 'Họ tên không được để trống'),
    phone: z.string().optional(),
    email: z.string().email('Email không hợp lệ').optional().or(z.literal('')),
    favoriteTopicIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Topic ID không hợp lệ')).optional(),
}).strip();

export const updateTrainerSchema = z.object({
    fullName: z.string().min(1).optional(),
    phone: z.string().optional(),
    email: z.string().email().optional().or(z.literal('')),
    favoriteTopicIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(),
    isActive: z.boolean().optional(),
}).strip();

// --- Guide (HDV) ---
export const createGuideSchema = z.object({
    fullName: z.string().min(1, 'Họ tên không được để trống'),
    phone: z.string().optional(),
    email: z.string().email('Email không hợp lệ').optional().or(z.literal('')),
    favoriteTopicIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/, 'Topic ID không hợp lệ')).optional(),
}).strip();

export const updateGuideSchema = z.object({
    fullName: z.string().min(1).optional(),
    phone: z.string().optional(),
    email: z.string().email().optional().or(z.literal('')),
    favoriteTopicIds: z.array(z.string().regex(/^[0-9a-fA-F]{24}$/)).optional(),
    isActive: z.boolean().optional(),
}).strip();

// --- Chi hội ---
export const createChiHoiSchema = z.object({
    name: z.string().min(1, 'Tên chi hội không được để trống'),
    description: z.string().optional(),
}).strip();

export const updateChiHoiSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
}).strip();

// --- Đội ---
export const createDoiSchema = z.object({
    name: z.string().min(1, 'Tên đội không được để trống'),
    chiHoiId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Chi hội ID không hợp lệ'),
}).strip();

export const updateDoiSchema = z.object({
    name: z.string().min(1).optional(),
    chiHoiId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
}).strip();

// --- Topic ---
export const createTopicSchema = z.object({
    name: z.string().min(1, 'Tên chủ đề không được để trống'),
    description: z.string().optional(),
}).strip();

export const updateTopicSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
}).strip();

// --- Lesson ---
export const createLessonSchema = z.object({
    topicId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Topic ID không hợp lệ'),
    name: z.string().min(1, 'Tên bài giảng không được để trống'),
    description: z.string().optional(),
    pdfUrl: z.string().optional(),
    slideUrl: z.string().optional(),
    externalLink: z.string().url('Link phải là URL hợp lệ').optional().or(z.literal('')),
}).strip();

export const updateLessonSchema = z.object({
    topicId: z.string().regex(/^[0-9a-fA-F]{24}$/).optional(),
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    pdfUrl: z.string().optional(),
    slideUrl: z.string().optional(),
    externalLink: z.string().url('Link phải là URL hợp lệ').optional().or(z.literal('')),
}).strip();
