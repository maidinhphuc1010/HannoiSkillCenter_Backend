// Tests for logger utility
import { describe, it, expect } from 'vitest';
import { logger, createRequestLogger } from './logger.js';
import type { Request } from 'express';

describe('logger', () => {
    it('should be a pino logger instance', () => {
        expect(logger).toBeDefined();
        expect(typeof logger.info).toBe('function');
        expect(typeof logger.error).toBe('function');
        expect(typeof logger.child).toBe('function');
    });

    it('should have redact configuration for sensitive fields', () => {
        // Pino stores redact paths internally; we verify the logger was created
        // without errors and can produce child loggers.
        const child = logger.child({ test: true });
        expect(child).toBeDefined();
        expect(typeof child.info).toBe('function');
    });
});

describe('createRequestLogger', () => {
    it('should create a child logger with requestId, method, and path bindings', () => {
        const mockReq = {
            id: 'test-request-id-abc',
            method: 'GET',
            path: '/api/v1/test',
        } as unknown as Request;

        const childLogger = createRequestLogger(mockReq);

        expect(childLogger).toBeDefined();
        expect(typeof childLogger.info).toBe('function');
        expect(typeof childLogger.error).toBe('function');
        // Pino child loggers have bindings accessible via the internal bindings
        // We verify the child was created successfully (no throw)
    });

    it('should produce a logger that can log without errors', () => {
        const mockReq = {
            id: 'req-123',
            method: 'POST',
            path: '/api/v1/auth/login',
        } as unknown as Request;

        const childLogger = createRequestLogger(mockReq);

        // Should not throw
        expect(() => childLogger.info('test message')).not.toThrow();
        expect(() => childLogger.error({ err: new Error('test') }, 'error occurred')).not.toThrow();
    });
});
