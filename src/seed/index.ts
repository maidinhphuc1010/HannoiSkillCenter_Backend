// seed/index.ts
// Tạo tài khoản admin khởi tạo nếu chưa tồn tại.
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';

const MONGODB_URI = process.env['MONGODB_URI'];
const ADMIN_EMAIL = process.env['ADMIN_EMAIL'] || 'admin@example.com';
const ADMIN_PASSWORD = process.env['ADMIN_PASSWORD'] || 'Admin@123!';
const ADMIN_NAME = process.env['ADMIN_NAME'] || 'Quản trị viên';

async function seed() {
    if (!MONGODB_URI) {
        console.error('[seed] MONGODB_URI chưa được cấu hình');
        process.exit(1);
    }

    console.log('[seed] Đang kết nối MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('[seed] Đã kết nối MongoDB');

    // Kiểm tra admin đã tồn tại chưa
    const existing = await User.findOne({ email: ADMIN_EMAIL });
    if (existing) {
        console.log(`[seed] Admin "${ADMIN_EMAIL}" đã tồn tại, bỏ qua.`);
    } else {
        const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
        await User.create({
            email: ADMIN_EMAIL,
            passwordHash,
            fullName: ADMIN_NAME,
            role: 'admin',
            isActive: true,
        });
        console.log(`[seed] Đã tạo tài khoản admin: ${ADMIN_EMAIL}`);
    }

    await mongoose.disconnect();
    console.log('[seed] Hoàn tất.');
}

seed().catch((err) => {
    console.error('[seed] Lỗi:', err);
    process.exit(1);
});
