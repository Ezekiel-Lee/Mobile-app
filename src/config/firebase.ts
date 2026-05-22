// src/config/firebase.ts
import { initializeApp, getApps } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getStorage } from 'firebase/storage';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';

// Firebase config — works in both Expo Go (.env) and APK build (app.json extra)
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

// Prevent duplicate initialization
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApps()[0];

export const db = getFirestore(app);
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
export const storage = getStorage(app);
export default app;