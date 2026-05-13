// middleware/requestId.ts
// Gắn requestId duy nhất cho mỗi request, ưu tiên header x-request-id nếu có.
// _Requirements: 19.3_
import crypto from 'node:crypto';
import type { RequestHandler } from 'express';

declare global {
    // eslint-disable-next-line @typescript-eslint/no-namespace
    namespace Express {
        interface Request {
            id: string;
        }
    }
}

export const requestId: RequestHandler = (req, res, next) => {
    const existing = req.headers['x-request-id'];
    req.id = typeof existing === 'string' && existing.length > 0
        ? existing
        : crypto.randomUUID();
    res.setHeader('x-request-id', req.id);
    next();
};
