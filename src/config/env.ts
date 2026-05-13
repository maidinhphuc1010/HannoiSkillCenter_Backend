// config/env.ts
// Load biến môi trường từ tệp .env (nếu có) rồi validate toàn bộ bằng Zod.
// Nếu thiếu/không hợp lệ biến bắt buộc → log tên biến và process.exit(1).
// _Requirements: 18.1, 18.2
import 'dotenv/config';
import { z } from 'zod';

/**
 * Chuyển chuỗi rỗng về `undefined` trước khi parse để các field optional/coerce
 * không cố gắng ép chuỗi rỗng thành số hay yêu cầu độ dài tối thiểu.
 */
const emptyToUndefined = (v: unknown): unknown =>
    typeof v === 'string' && v.trim() === '' ? undefined : v;

const optionalString = z.preprocess(emptyToUndefined, z.string().optional());

const envSchema = z.object({
    // --- Ứng dụng ---------------------------------------------------------------
    APP_NAME: z.string().min(1, 'APP_NAME không được để trống'),
    APP_ENV: z.enum(['development', 'test', 'production'], {
        errorMap: () => ({ message: 'APP_ENV phải là development | test | production' }),
    }),
    FRONTEND_URL: z.string().url('FRONTEND_URL phải là URL hợp lệ'),
    API_URL: z.string().url('API_URL phải là URL hợp lệ'),

    // --- Database ---------------------------------------------------------------
    MONGODB_URI: z.string().min(1, 'MONGODB_URI không được để trống'),

    // --- JWT --------------------------------------------------------------------
    JWT_SECRET: z.string().min(32, 'JWT_SECRET phải dài tối thiểu 32 ký tự'),
    JWT_EXPIRES_IN: z.string().min(1, 'JWT_EXPIRES_IN không được để trống'),
    REFRESH_TOKEN_SECRET: z
        .string()
        .min(32, 'REFRESH_TOKEN_SECRET phải dài tối thiểu 32 ký tự'),
    REFRESH_TOKEN_EXPIRES_IN: z
        .string()
        .min(1, 'REFRESH_TOKEN_EXPIRES_IN không được để trống'),

    // --- Google OAuth (optional) -----------------------------------------------
    GOOGLE_CLIENT_ID: optionalString,
    GOOGLE_CLIENT_SECRET: optionalString,
    GOOGLE_CALLBACK_URL: optionalString,

    // --- Firebase (cho Google login) -------------------------------------------
    FIREBASE_PROJECT_ID: optionalString,
    FIREBASE_SERVICE_ACCOUNT_KEY: optionalString, // JSON string

    // --- Uploads ----------------------------------------------------------------
    UPLOAD_DRIVER: z.enum(['local', 'supabase']).default('local'),
    UPLOAD_DIR: z.string().min(1).default('./uploads'),
    MAX_PDF_SIZE_MB: z.coerce
        .number({ invalid_type_error: 'MAX_PDF_SIZE_MB phải là số' })
        .int()
        .min(1, 'MAX_PDF_SIZE_MB phải >= 1')
        .default(20),
    MAX_IMAGE_SIZE_MB: z.coerce
        .number({ invalid_type_error: 'MAX_IMAGE_SIZE_MB phải là số' })
        .int()
        .min(1, 'MAX_IMAGE_SIZE_MB phải >= 1')
        .default(5),
    MAX_VIDEO_SIZE_MB: z.coerce
        .number({ invalid_type_error: 'MAX_VIDEO_SIZE_MB phải là số' })
        .int()
        .min(1, 'MAX_VIDEO_SIZE_MB phải >= 1')
        .default(100),

    // --- Supabase Storage (bắt buộc khi UPLOAD_DRIVER=supabase) ---------------
    SUPABASE_URL: optionalString,
    SUPABASE_SERVICE_KEY: optionalString,
    SUPABASE_STORAGE_BUCKET: optionalString,

    // --- Email (optional) -------------------------------------------------------
    MAIL_HOST: optionalString,
    MAIL_PORT: z.preprocess(
        emptyToUndefined,
        z.coerce
            .number({ invalid_type_error: 'MAIL_PORT phải là số' })
            .int()
            .min(1)
            .max(65535)
            .optional(),
    ),
    MAIL_USER: optionalString,
    MAIL_PASSWORD: optionalString,
    MAIL_FROM: optionalString,

    // --- Admin seed -------------------------------------------------------------
    ADMIN_EMAIL: z.string().email('ADMIN_EMAIL phải là email hợp lệ'),
    ADMIN_PASSWORD: z
        .string()
        .min(8, 'ADMIN_PASSWORD phải dài tối thiểu 8 ký tự'),
    ADMIN_NAME: z.string().min(1, 'ADMIN_NAME không được để trống'),
});

/** Kiểu `Env` dùng xuyên suốt ứng dụng (đã được validate + coerce). */
export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
    // eslint-disable-next-line no-console
    console.error('[env] Cấu hình môi trường không hợp lệ:');
    for (const issue of parsed.error.issues) {
        const path = issue.path.length > 0 ? issue.path.join('.') : '(root)';
        // eslint-disable-next-line no-console
        console.error(`  - ${path}: ${issue.message}`);
    }
    process.exit(1);
}

export const env: Env = parsed.data;
