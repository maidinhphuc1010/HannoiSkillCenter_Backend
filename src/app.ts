// app.ts
// Wire Express app: helmet, CORS, cookie-parser, rate limit, static uploads.
// _Requirements: 22.2, 22.3, 22.4_
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import path from 'node:path';

import { env } from './config/env.js';
import { requestId } from './middleware/requestId.js';
import { uploadRouter } from './routes/upload.js';
import { authRouter } from './routes/auth.js';
import { googleAuthRouter } from './routes/google-auth.js';
import { usersRouter } from './routes/users.js';
import { trainersRouter } from './routes/trainers.js';
import { guidesRouter } from './routes/guides.js';
import { chiHoiRouter } from './routes/chi-hoi.js';
import { doiRouter } from './routes/doi.js';
import { topicsRouter } from './routes/topics.js';
import { lessonsRouter } from './routes/lessons.js';
import { schedulesRouter } from './routes/schedules.js';
import { reportsRouter } from './routes/reports.js';
import { participationsRouter } from './routes/participations.js';
import { statisticsRouter } from './routes/statistics.js';
import { exportRouter } from './routes/export.js';
import { lookupRouter } from './routes/lookup.js';
import { notificationsRouter } from './routes/notifications.js';
import { registrationLockRouter } from './routes/registration-lock.js';
import { errorHandler } from './middleware/error.js';

const app = express();

// --- Security headers (Helmet) ---
// Disable CSP in development for easier debugging
app.use(
    helmet({
        contentSecurityPolicy: env.APP_ENV === 'production' ? undefined : false,
    }),
);

// --- CORS ---
app.use(
    cors({
        origin: (origin, callback) => {
            // Cho phép requests không có origin (mobile apps, curl, etc.)
            if (!origin) return callback(null, true);
            // Trong development, cho phép tất cả localhost origins
            if (env.APP_ENV === 'development' && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
                return callback(null, true);
            }
            // Production: chỉ cho phép FRONTEND_URL
            if (origin === env.FRONTEND_URL) {
                return callback(null, true);
            }
            callback(new Error('Not allowed by CORS'));
        },
        credentials: true,
    }),
);

// --- Body parsers ---
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// --- Cookie parser ---
app.use(cookieParser());

// --- Request ID ---
app.use(requestId);

// --- Rate limiter for auth routes ---
const authRateLimiter = rateLimit({
    windowMs: 60 * 1000, // 1 phút
    max: 10, // 10 requests per IP per window
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        message: 'Quá nhiều yêu cầu, vui lòng thử lại sau',
        code: 'RATE_LIMITED',
        details: null,
    },
});

// Apply rate limit to specific auth endpoints
app.use('/api/v1/auth/login', authRateLimiter);
app.use('/api/v1/auth/register', authRateLimiter);
app.use('/api/v1/auth/refresh', authRateLimiter);
app.use('/api/v1/auth/forgot-password', authRateLimiter);
app.use('/api/v1/auth/reset-password', authRateLimiter);

// --- Static file serving for uploads ---
const uploadDir = path.resolve(env.UPLOAD_DIR);
app.use('/uploads', express.static(uploadDir));

// --- Health check ---
app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
});

// TODO: Mount route modules here (auth, catalog, schedules, reports, etc.)

// --- Auth routes ---
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/auth', googleAuthRouter);

// --- Upload routes ---
app.use('/api/v1/upload', uploadRouter);

// --- Admin: Users (Ủy viên + TNV) ---
app.use('/api/v1/users', usersRouter);

// --- Admin: Catalog CRUD ---
app.use('/api/v1/trainers', trainersRouter);
app.use('/api/v1/guides', guidesRouter);
app.use('/api/v1/chi-hoi', chiHoiRouter);
app.use('/api/v1/doi', doiRouter);
app.use('/api/v1/topics', topicsRouter);
app.use('/api/v1/lessons', lessonsRouter);

// --- Schedule management ---
app.use('/api/v1/schedules', schedulesRouter);

// --- Reports ---
app.use('/api/v1/reports', reportsRouter);

// --- TNV Participations ---
app.use('/api/v1/participations', participationsRouter);

// --- Statistics ---
app.use('/api/v1/statistics', statisticsRouter);

// --- Export ---
app.use('/api/v1/export', exportRouter);

// --- Lookup (read-only cho Ủy viên khi đăng ký lịch) ---
app.use('/api/v1/lookup', lookupRouter);

// --- Notifications ---
app.use('/api/v1/notifications', notificationsRouter);

// --- Registration Lock ---
app.use('/api/v1/registration-lock', registrationLockRouter);

// --- Central error handler ---
app.use(errorHandler);

export { app };
