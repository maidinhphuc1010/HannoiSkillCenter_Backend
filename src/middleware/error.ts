/**
 * Middleware xử lý lỗi tập trung.
 * Map các loại lỗi (HttpError, ZodError, Multer, CastError) sang response JSON chuẩn.
 * Body JSON dạng: { message: string, code: string, details: object | null }
 * _Requirements: 19.1, 19.2, 19.3, 19.4_
 */
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { HttpError } from '../utils/HttpError.js';

/**
 * Kiểm tra lỗi Multer LIMIT_FILE_SIZE.
 */
function isMulterLimitError(err: unknown): err is { code: string; field?: string } {
    return (
        typeof err === 'object' &&
        err !== null &&
        'code' in err &&
        (err as { code: string }).code === 'LIMIT_FILE_SIZE'
    );
}

/**
 * Kiểm tra CastError (Mongoose).
 */
function isCastError(err: unknown): err is { name: string; kind: string; path: string } {
    return (
        typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        (err as { name: string }).name === 'CastError'
    );
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
    const isDev = process.env.APP_ENV === 'development';

    let status: number;
    let code: string;
    let message: string;
    let details: Record<string, unknown> | null = null;

    if (err instanceof HttpError) {
        status = err.status;
        code = err.code;
        message = err.message;
        details = err.details;
    } else if (err instanceof ZodError) {
        status = 400;
        code = 'VALIDATION_ERROR';
        message = 'Dữ liệu không hợp lệ';
        details = err.flatten() as unknown as Record<string, unknown>;
    } else if (isMulterLimitError(err)) {
        status = 413;
        code = 'UPLOAD_TOO_LARGE';
        message = 'Tệp vượt quá kích thước cho phép';
    } else if (isCastError(err)) {
        status = 400;
        code = 'INVALID_ID';
        message = 'ID không hợp lệ';
        details = { path: (err as { path: string }).path };
    } else {
        status = 500;
        code = 'INTERNAL_ERROR';
        message = 'Lỗi hệ thống';
    }

    // Log (simplified — full logger integration in task 2.3)
    if (isDev && err instanceof Error && err.stack) {
        // In development, include stack in log but NOT in response unless dev
    }

    const body: Record<string, unknown> = { message, code, details };

    // Chỉ trả stack khi APP_ENV === 'development'
    if (isDev && err instanceof Error) {
        body.stack = err.stack;
    }

    res.status(status).json(body);
};
