// config/firebase.ts
// Khởi tạo Firebase Admin SDK để verify ID token từ frontend.

import admin from 'firebase-admin';
import { env } from './env.js';

let firebaseApp: admin.app.App | null = null;

export function getFirebaseAdmin(): admin.app.App {
    if (!firebaseApp) {
        // Nếu có FIREBASE_SERVICE_ACCOUNT_KEY (JSON string), dùng nó
        // Nếu không, dùng Application Default Credentials
        if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
            const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
            firebaseApp = admin.initializeApp({
                credential: admin.credential.cert(serviceAccount),
            });
        } else {
            // Fallback: dùng projectId từ env
            firebaseApp = admin.initializeApp({
                projectId: process.env.FIREBASE_PROJECT_ID,
            });
        }
    }
    return firebaseApp;
}

/**
 * Verify Firebase ID token và trả về decoded token.
 */
export async function verifyFirebaseToken(idToken: string): Promise<admin.auth.DecodedIdToken> {
    const app = getFirebaseAdmin();
    return app.auth().verifyIdToken(idToken);
}
