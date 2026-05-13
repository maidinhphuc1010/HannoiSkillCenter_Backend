// services/storage.ts
// Abstraction layer cho upload file — hỗ trợ local và Supabase Storage.
import path from 'node:path';
import fs from 'node:fs/promises';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from '../config/env.js';

export interface UploadResult {
    /** Public URL hoặc relative path để truy cập file */
    url: string;
    /** Tên file đã lưu */
    filename: string;
}

export interface StorageDriver {
    upload(file: Express.Multer.File, folder: string): Promise<UploadResult>;
    delete(fileUrl: string): Promise<void>;
}

// ─── Local Driver ────────────────────────────────────────────────────────────

class LocalDriver implements StorageDriver {
    private baseDir: string;

    constructor() {
        this.baseDir = path.resolve(env.UPLOAD_DIR);
    }

    async upload(file: Express.Multer.File, folder: string): Promise<UploadResult> {
        const dir = path.join(this.baseDir, folder);
        await fs.mkdir(dir, { recursive: true });

        const ext = path.extname(file.originalname);
        const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;
        const filePath = path.join(dir, filename);

        await fs.writeFile(filePath, file.buffer);

        return {
            url: `/uploads/${folder}/${filename}`,
            filename,
        };
    }

    async delete(fileUrl: string): Promise<void> {
        const relativePath = fileUrl.replace(/^\/uploads\//, '');
        const fullPath = path.join(this.baseDir, relativePath);
        await fs.unlink(fullPath).catch(() => { });
    }
}

// ─── Supabase Storage Driver ─────────────────────────────────────────────────

class SupabaseDriver implements StorageDriver {
    private supabase: SupabaseClient;
    private bucket: string;

    constructor() {
        if (!env.SUPABASE_URL) {
            throw new Error('SUPABASE_URL là bắt buộc khi UPLOAD_DRIVER=supabase');
        }
        if (!env.SUPABASE_SERVICE_KEY) {
            throw new Error('SUPABASE_SERVICE_KEY là bắt buộc khi UPLOAD_DRIVER=supabase');
        }
        if (!env.SUPABASE_STORAGE_BUCKET) {
            throw new Error('SUPABASE_STORAGE_BUCKET là bắt buộc khi UPLOAD_DRIVER=supabase');
        }

        this.bucket = env.SUPABASE_STORAGE_BUCKET;
        this.supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY);
    }

    async upload(file: Express.Multer.File, folder: string): Promise<UploadResult> {
        const ext = path.extname(file.originalname);
        const filename = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`;

        const { error } = await this.supabase.storage
            .from(this.bucket)
            .upload(filename, file.buffer, {
                contentType: file.mimetype,
                upsert: false,
            });

        if (error) {
            throw new Error(`Supabase upload failed: ${error.message}`);
        }

        // Lấy public URL
        const { data } = this.supabase.storage
            .from(this.bucket)
            .getPublicUrl(filename);

        return {
            url: data.publicUrl,
            filename,
        };
    }

    async delete(fileUrl: string): Promise<void> {
        // Public URL dạng: https://xxx.supabase.co/storage/v1/object/public/bucket/folder/file.jpg
        // Cần extract path sau bucket name
        const marker = `/storage/v1/object/public/${this.bucket}/`;
        const idx = fileUrl.indexOf(marker);
        if (idx === -1) return;

        const filePath = fileUrl.slice(idx + marker.length);
        await this.supabase.storage.from(this.bucket).remove([filePath]);
    }
}

// ─── Factory ─────────────────────────────────────────────────────────────────

let _driver: StorageDriver | null = null;

export function getStorageDriver(): StorageDriver {
    if (!_driver) {
        _driver = env.UPLOAD_DRIVER === 'supabase' ? new SupabaseDriver() : new LocalDriver();
    }
    return _driver;
}
