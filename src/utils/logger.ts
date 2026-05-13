// utils/logger.ts
// Pino logger instance with redaction of sensitive fields and child logger factory.
// _Requirements: 19.3, 22.5_

import pino from 'pino';
import type { Request } from 'express';

/**
 * Root Pino logger.
 * - Redacts `Authorization` header and `password`/`passwordHash` fields at any depth.
 * - Uses `pino-pretty` transport in development for human-readable output.
 */
export const logger = pino({
    level: process.env.APP_ENV === 'test' ? 'silent' : 'info',
    redact: {
        paths: [
            'req.headers.authorization',
            '*.password',
            '*.passwordHash',
        ],
        censor: '[REDACTED]',
    },
    ...(process.env.APP_ENV === 'development'
        ? { transport: { target: 'pino-pretty', options: { colorize: true } } }
        : {}),
});

/**
 * Creates a child logger bound with request context.
 * Useful inside route handlers and services to correlate logs with a specific request.
 */
export function createRequestLogger(req: Request) {
    return logger.child({
        requestId: req.id,
        method: req.method,
        path: req.path,
    });
}
