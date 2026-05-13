// config/socket.ts
// Cấu hình Socket.IO server cho realtime updates.

import { Server as HttpServer } from 'node:http';
import { Server, Socket } from 'socket.io';
import { env } from './env.js';
import { verifyAccessToken } from '../modules/auth/auth.utils.js';

let io: Server | null = null;

/**
 * Khởi tạo Socket.IO server gắn vào HTTP server.
 */
export function initSocketIO(httpServer: HttpServer): Server {
    io = new Server(httpServer, {
        cors: {
            origin: (origin, callback) => {
                if (!origin) return callback(null, true);
                if (env.APP_ENV === 'development' && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
                    return callback(null, true);
                }
                if (origin === env.FRONTEND_URL) {
                    return callback(null, true);
                }
                callback(new Error('Not allowed by CORS'));
            },
            credentials: true,
        },
    });

    // Middleware xác thực Socket.IO
    io.use((socket: Socket, next) => {
        const token = socket.handshake.auth?.token || socket.handshake.query?.token;

        if (!token) {
            return next(new Error('Vui lòng đăng nhập'));
        }

        try {
            const decoded = verifyAccessToken(token as string);
            // Gắn user info vào socket data
            socket.data.userId = decoded.sub;
            socket.data.role = decoded.role;
            next();
        } catch {
            next(new Error('Token không hợp lệ'));
        }
    });

    io.on('connection', (socket: Socket) => {
        const { userId, role } = socket.data;

        // Tự động join room theo userId và role
        socket.join(`user:${userId}`);
        socket.join(`role:${role}`);

        // Admin join room admin
        if (role === 'admin') {
            socket.join('admin');
        }

        socket.on('disconnect', () => {
            // Cleanup nếu cần
        });
    });

    return io;
}

/**
 * Lấy instance Socket.IO (dùng trong routes/services để emit events).
 */
export function getIO(): Server {
    if (!io) {
        throw new Error('Socket.IO chưa được khởi tạo');
    }
    return io;
}

// ─── Event emitters cho các module khác gọi ──────────────────────────────────

/**
 * Thông báo khi có lịch mới được tạo.
 * → Gửi cho admin + tất cả TNV (để cập nhật danh sách lịch)
 */
export function emitScheduleCreated(schedule: unknown): void {
    if (!io) return;
    io.to('admin').emit('schedule:created', schedule);
    io.to('role:tnv').emit('schedule:created', schedule);
}

/**
 * Thông báo khi lịch được cập nhật.
 * → Gửi cho admin + ủy viên sở hữu
 */
export function emitScheduleUpdated(schedule: unknown, uyVienId: string): void {
    if (!io) return;
    io.to('admin').emit('schedule:updated', schedule);
    io.to(`user:${uyVienId}`).emit('schedule:updated', schedule);
    io.to('role:tnv').emit('schedule:updated', schedule);
}

/**
 * Thông báo khi lịch bị hủy.
 * → Gửi cho admin + ủy viên sở hữu + tất cả TNV
 */
export function emitScheduleCancelled(schedule: unknown, uyVienId: string): void {
    if (!io) return;
    io.to('admin').emit('schedule:cancelled', schedule);
    io.to(`user:${uyVienId}`).emit('schedule:cancelled', schedule);
    io.to('role:tnv').emit('schedule:cancelled', schedule);
}

/**
 * Thông báo khi có báo cáo mới.
 * → Gửi cho admin
 */
export function emitReportCreated(report: unknown): void {
    if (!io) return;
    io.to('admin').emit('report:created', report);
}

/**
 * Thông báo khi TNV đăng ký tham gia lịch.
 * → Gửi cho ủy viên sở hữu lịch đó
 */
export function emitParticipationRegistered(scheduleId: string, uyVienId: string, data: unknown): void {
    if (!io) return;
    io.to(`user:${uyVienId}`).emit('participation:registered', { scheduleId, ...data as object });
}

/**
 * Thông báo khi TNV hủy đăng ký.
 * → Gửi cho ủy viên sở hữu lịch đó
 */
export function emitParticipationCancelled(scheduleId: string, uyVienId: string): void {
    if (!io) return;
    io.to(`user:${uyVienId}`).emit('participation:cancelled', { scheduleId });
}
