// src/services/firebase/authService.ts
import {
  signInAnonymously,
  onAuthStateChanged,
  signOut,
  User,
} from 'firebase/auth';
import { auth } from '../../config/firebase';
import { doc, setDoc, getDoc } from 'firebase/firestore';
import { db } from '../../config/firebase';

// ─── Sign in anonymously ───────────────────────────────────────────────────
export async function signInAnon(): Promise<User> {
  const result = await signInAnonymously(auth);
  return result.user;
}

// ─── Sign out ──────────────────────────────────────────────────────────────
export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

// ─── Get current user ──────────────────────────────────────────────────────
export function getCurrentUser(): User | null {
  return auth.currentUser;
}

// ─── Save team to Firestore under user's UID ──────────────────────────────
export async function saveTeamToFirestore(teamData: {
  teamId: string;
  teamName: string;
  memberNames: string[];
  gradeLevel: string;
  discriminator: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Not authenticated');

  await setDoc(doc(db, 'teams', user.uid), {
    ...teamData,
    uid: user.uid,
    createdAt: new Date(),
  });
}

// ─── Get team from Firestore ───────────────────────────────────────────────
export async function getTeamFromFirestore(): Promise<any | null> {
  const user = auth.currentUser;
  if (!user) return null;

  const docSnap = await getDoc(doc(db, 'teams', user.uid));
  return docSnap.exists() ? docSnap.data() : null;
}

// ─── Listen to auth state ──────────────────────────────────────────────────
export function onAuthChanged(callback: (user: User | null) => void) {
  return onAuthStateChanged(auth, callback);
}
