import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'ID không hợp lệ');

export const createScheduleSchema = z.object({
    topicId: objectId,
    lessonId: objectId,
    trainerId: objectId,
    guideId: objectId,
    startAt: z.coerce.date(),
    // endAt đã bỏ — không cần thời gian kết thúc
    audience: z.string().min(1, 'Đối tượng không được để trống'),
    expectedCount: z.coerce.number().int().min(1, 'Số lượng dự kiến phải lớn hơn 0'),
    location: z.string().min(1, 'Địa điểm không được để trống'),
    chiHoiId: objectId.optional(),
    uyVienId: objectId.optional(), // Admin có thể chỉ định, Ủy viên tự gán
}).strip();

export const updateScheduleSchema = z.object({
    topicId: objectId.optional(),
    lessonId: objectId.optional(),
    trainerId: objectId.optional(),
    guideId: objectId.optional(),
    startAt: z.coerce.date().optional(),
    audience: z.string().min(1).optional(),
    expectedCount: z.coerce.number().int().min(1, 'Số lượng dự kiến phải lớn hơn 0').optional(),
    location: z.string().min(1).optional(),
    chiHoiId: objectId.optional(),
    changeReason: z.string().min(10, 'Vui lòng nhập lý do thay đổi (tối thiểu 10 ký tự)'),
}).strip();

export const cancelScheduleSchema = z.object({
    cancelReason: z.string().min(10, 'Vui lòng nhập lý do thay đổi (tối thiểu 10 ký tự)'),
}).strip();

export type CreateScheduleInput = z.infer<typeof createScheduleSchema>;
export type UpdateScheduleInput = z.infer<typeof updateScheduleSchema>;
export type CancelScheduleInput = z.infer<typeof cancelScheduleSchema>;
