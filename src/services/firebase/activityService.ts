// src/services/firebase/activityService.ts
import {
  collection, addDoc, getDocs, query, orderBy, Timestamp,
} from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { db, auth } from '../../config/firebase';
import {
  ParachuteActivityResult, SoundActivityResult, HandFanActivityResult,
  EarthquakeActivityResult, StretchActivityResult,
  ReactionActivityResult, BreathingActivityResult,
} from '../../types';

// ─── Ensure user is authenticated before Firestore write ──────────────────
async function ensureAuth(): Promise<void> {
  if (!auth.currentUser) {
    try {
      await signInAnonymously(auth);
    } catch (e) {
      console.warn('Anonymous auth failed:', e);
      throw new Error('Not authenticated');
    }
  }
}

// ─── Activity 1: Parachute ─────────────────────────────────────────────────
export async function saveParachuteResult(result: ParachuteActivityResult): Promise<string> {
  await ensureAuth();
  const docRef = await addDoc(collection(db, 'parachute_results'), {
    ...result,
    uid: auth.currentUser?.uid,
    createdAt: Timestamp.fromDate(result.createdAt),
    attempts: result.attempts.map(a => ({
      ...a, timestamp: Timestamp.fromDate(a.timestamp),
    })),
  });
  return docRef.id;
}

export async function getParachuteLeaderboard(): Promise<ParachuteActivityResult[]> {
  const q = query(collection(db, 'parachute_results'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    ...(doc.data() as ParachuteActivityResult),
    createdAt: (doc.data().createdAt as Timestamp).toDate(),
  }));
}

// ─── Activity 2: Sound ─────────────────────────────────────────────────────
export async function saveSoundResult(result: SoundActivityResult): Promise<string> {
  await ensureAuth();
  const docRef = await addDoc(collection(db, 'sound_results'), {
    ...result,
    uid: auth.currentUser?.uid,
    createdAt: Timestamp.fromDate(result.createdAt),
    measurements: result.measurements.map(m => ({
      ...m, timestamp: Timestamp.fromDate(m.timestamp),
    })),
  });
  return docRef.id;
}

export async function getSoundLeaderboard(): Promise<SoundActivityResult[]> {
  const q = query(collection(db, 'sound_results'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    ...(doc.data() as SoundActivityResult),
    createdAt: (doc.data().createdAt as Timestamp).toDate(),
  }));
}

// ─── Activity 3: Hand Fan ──────────────────────────────────────────────────
export async function saveHandFanResult(result: HandFanActivityResult): Promise<string> {
  await ensureAuth();
  const docRef = await addDoc(collection(db, 'handfan_results'), {
    ...result,
    uid: auth.currentUser?.uid,
    createdAt: Timestamp.fromDate(result.createdAt),
  });
  return docRef.id;
}

export async function getHandFanLeaderboard(): Promise<HandFanActivityResult[]> {
  const q = query(collection(db, 'handfan_results'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    ...(doc.data() as HandFanActivityResult),
    createdAt: (doc.data().createdAt as Timestamp).toDate(),
  }));
}

// ─── Activity 4: Earthquake ────────────────────────────────────────────────
export async function saveEarthquakeResult(result: EarthquakeActivityResult): Promise<string> {
  await ensureAuth();
  const docRef = await addDoc(collection(db, 'earthquake_results'), {
    ...result,
    uid: auth.currentUser?.uid,
    createdAt: Timestamp.fromDate(result.createdAt),
  });
  return docRef.id;
}

export async function getEarthquakeLeaderboard(): Promise<EarthquakeActivityResult[]> {
  const q = query(collection(db, 'earthquake_results'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    ...(doc.data() as EarthquakeActivityResult),
    createdAt: (doc.data().createdAt as Timestamp).toDate(),
  }));
}

// ─── Activity 5: Stretch ───────────────────────────────────────────────────
export async function saveStretchResult(result: StretchActivityResult): Promise<string> {
  await ensureAuth();
  const docRef = await addDoc(collection(db, 'stretch_results'), {
    ...result,
    uid: auth.currentUser?.uid,
    createdAt: Timestamp.fromDate(result.createdAt),
    attempts: result.attempts.map(a => ({
      ...a, timestamp: Timestamp.fromDate(a.timestamp),
    })),
  });
  return docRef.id;
}

export async function getStretchLeaderboard(): Promise<StretchActivityResult[]> {
  const q = query(collection(db, 'stretch_results'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    ...(doc.data() as StretchActivityResult),
    createdAt: (doc.data().createdAt as Timestamp).toDate(),
  }));
}

// ─── Activity 6: Reaction ──────────────────────────────────────────────────
export async function saveReactionResult(result: ReactionActivityResult): Promise<string> {
  await ensureAuth();
  const docRef = await addDoc(collection(db, 'reaction_results'), {
    ...result,
    uid: auth.currentUser?.uid,
    createdAt: Timestamp.fromDate(result.createdAt),
    attempts: result.attempts.map(a => ({
      ...a, timestamp: Timestamp.fromDate(a.timestamp),
    })),
  });
  return docRef.id;
}

export async function getReactionLeaderboard(): Promise<ReactionActivityResult[]> {
  const q = query(collection(db, 'reaction_results'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    ...(doc.data() as ReactionActivityResult),
    createdAt: (doc.data().createdAt as Timestamp).toDate(),
  }));
}

// ─── Activity 7: Breathing ─────────────────────────────────────────────────
export async function saveBreathingResult(result: BreathingActivityResult): Promise<string> {
  await ensureAuth();
  const docRef = await addDoc(collection(db, 'breathing_results'), {
    ...result,
    uid: auth.currentUser?.uid,
    createdAt: Timestamp.fromDate(result.createdAt),
    attempts: result.attempts.map(a => ({
      ...a, timestamp: Timestamp.fromDate(a.timestamp),
    })),
  });
  return docRef.id;
}

export async function getBreathingLeaderboard(): Promise<BreathingActivityResult[]> {
  const q = query(collection(db, 'breathing_results'), orderBy('createdAt', 'desc'));
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({
    ...(doc.data() as BreathingActivityResult),
    createdAt: (doc.data().createdAt as Timestamp).toDate(),
  }));
}