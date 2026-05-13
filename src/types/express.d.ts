// Type augmentation for Express Request to include `id` field (requestId)
// and `user` field (authenticated user).
// This file is auto-included by TypeScript via the `src` include in tsconfig.json.

declare namespace Express {
    interface Request {
        /** Unique request identifier — either from `x-request-id` header or auto-generated UUID. */
        id: string;
        /** Authenticated user attached by requireAuth middleware. */
        user?: {
            id: string;
            role: 'admin' | 'uy_vien' | 'tnv';
            isActive: boolean;
        };
        /** Resource loaded by requireOwnership middleware. */
        resource?: unknown;
    }
}
