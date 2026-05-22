// src/config/firebase.ts
import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getAuth, getReactNativePersistence } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

const firebaseConfig = {
  apiKey:
    process.env.EXPO_PUBLIC_FIREBASE_API_KEY ??
    Constants.expoConfig?.extra?.firebaseApiKey ??
    'AIzaSyCIz_sS_kM9PkJqefWdZei-dO_gkHNkdyM',
  authDomain:
    process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN ??
    Constants.expoConfig?.extra?.firebaseAuthDomain ??
    'stemmlab-dd2a1.firebaseapp.com',
  projectId:
    process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID ??
    Constants.expoConfig?.extra?.firebaseProjectId ??
    'stemmlab-dd2a1',
  storageBucket:
    process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET ??
    Constants.expoConfig?.extra?.firebaseStorageBucket ??
    'stemmlab-dd2a1.firebasestorage.app',
  messagingSenderId:
    process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID ??
    Constants.expoConfig?.extra?.firebaseMessagingSenderId ??
    '548089062734',
  appId:
    process.env.EXPO_PUBLIC_FIREBASE_APP_ID ??
    Constants.expoConfig?.extra?.firebaseAppId ??
    '1:548089062734:web:ede40c139c8ebd78e8ea1f',
};

// ─── Prevent duplicate app initialization ─────────────────────────────────
const app = getApps().length === 0
  ? initializeApp(firebaseConfig)
  : getApp();

// ─── Prevent duplicate auth initialization ────────────────────────────────
let auth: ReturnType<typeof getAuth>;
try {
  auth = initializeAuth(app, {
    persistence: getReactNativePersistence(AsyncStorage),
  });
} catch (e) {
  // Auth already initialized — get existing instance
  auth = getAuth(app);
}

export { auth };
export const db = getFirestore(app);
export const storage = getStorage(app);
export default app;