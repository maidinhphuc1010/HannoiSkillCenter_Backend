// server.ts
// Bootstrap: connect to MongoDB, init Socket.IO, then start HTTP server.
// _Requirements: 22.2, 22.3, 22.4_
import { createServer } from 'node:http';
import mongoose from 'mongoose';

import { env } from './config/env.js';
import { app } from './app.js';
import { initSocketIO } from './config/socket.js';
import { startScheduledJobs } from './jobs/scheduler.js';

const PORT = parseInt(process.env['PORT'] ?? '2000', 10);

async function bootstrap(): Promise<void> {
    try {
        await mongoose.connect(env.MONGODB_URI);
        // eslint-disable-next-line no-console
        console.log(`[server] Kết nối MongoDB thành công`);
    } catch (error) {
        // eslint-disable-next-line no-console
        console.error('[server] Không thể kết nối MongoDB:', error);
        process.exit(1);
    }

    // Tạo HTTP server từ Express app
    const httpServer = createServer(app);

    // Khởi tạo Socket.IO
    initSocketIO(httpServer);
    // eslint-disable-next-line no-console
    console.log('[server] Socket.IO đã khởi tạo');

    // Khởi động cron jobs
    startScheduledJobs();

    httpServer.listen(PORT, () => {
        // eslint-disable-next-line no-console
        console.log(
            `[server] ${env.APP_NAME} đang chạy tại http://localhost:${PORT} (${env.APP_ENV})`,
        );
    });
}

bootstrap();
