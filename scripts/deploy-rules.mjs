// بيرفع قواعد الحماية من firestore.rules لـ Firebase أوتوماتيك
import admin from 'firebase-admin';
import { readFileSync } from 'node:fs';

if (!process.env.FIREBASE_SA) { console.log('FIREBASE_SA secret is missing'); process.exit(0); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SA)) });
await admin.securityRules().releaseFirestoreRulesetFromSource(readFileSync('firestore.rules', 'utf8'));
console.log('Firestore rules released');
