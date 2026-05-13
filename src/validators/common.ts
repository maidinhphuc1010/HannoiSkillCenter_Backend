import { z } from 'zod';

/** Pagination query params */
export const paginationSchema = z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
});

/** MongoDB ObjectId string */
export const objectIdSchema = z.string().regex(/^[0-9a-fA-F]{24}$/, 'ID không hợp lệ');

/** Date range filter */
export const dateRangeSchema = z.object({
    from: z.coerce.date().optional(),
    to: z.coerce.date().optional(),
});

export type PaginationInput = z.infer<typeof paginationSchema>;
