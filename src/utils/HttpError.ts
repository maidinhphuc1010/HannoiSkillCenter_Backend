/**
 * Lỗi HTTP tùy chỉnh dùng xuyên suốt ứng dụng.
 * Cho phép controller/service ném lỗi có status, code, message và details.
 * _Requirements: 19.2_
 */
export class HttpError extends Error {
    constructor(
        public status: number,
        public code: string,
        message: string,
        public details: Record<string, unknown> | null = null,
    ) {
        super(message);
        this.name = 'HttpError';
    }
}
