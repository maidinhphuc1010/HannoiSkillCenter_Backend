import { z } from 'zod';

export const createReportSchema = z.object({
    scheduleId: z.string().regex(/^[0-9a-fA-F]{24}$/, 'Schedule ID không hợp lệ'),
    hasEvaluation: z.coerce.boolean(),
    hasOpeningActivity: z.coerce.boolean(),
    additionalNotes: z.string().optional(),

    // Thông tin thực tế (ủy viên nhập lại chính xác)
    actualStartAt: z.coerce.date().optional(),
    actualLocation: z.string().optional(),
    actualAudience: z.string().optional(),
    actualExpectedCount: z.coerce.number().int().min(0).optional(),
    actualAttendeeCount: z.coerce.number().int().min(0).optional(),
    actualTrainerName: z.string().optional(),
    actualGuideName: z.string().optional(),
    actualTopicName: z.string().optional(),
    actualLessonName: z.string().optional(),
}).strip();

export type CreateReportInput = z.infer<typeof createReportSchema>;
