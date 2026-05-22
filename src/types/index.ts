// src/types/index.ts

export interface Team {
  id: string;
  teamName: string;
  memberNames: string[];
  gradeLevel: string;
  discriminator: string;
}

// ─── Activity 1: Parachute ─────────────────────────────────────────────────
export interface ParachuteAttempt {
  id: string;
  designName: string;
  dropHeight: number;        // metres
  toyMassG: number;          // grams
  predictedTime: number;     // seconds
  actualFallTime: number;    // seconds
  contactTime: number;       // seconds
  bounces: boolean;
  finalVelocity: number;     // m/s
  acceleration: number;      // m/s²
  netForce: number;          // N
  weight: number;            // N
  dragForce: number;         // N
  gForce: number;            // g
  notes: string;
  timestamp: Date;
}

export interface ParachuteActivityResult {
  teamId: string;
  teamName: string;
  attempts: ParachuteAttempt[];
  createdAt: Date;
}

// ─── Activity 2: Sound ─────────────────────────────────────────────────────
export interface SoundMeasurement {
  id: string;
  action: string;
  prediction: string;
  decibels: number;
  latitude: number;
  longitude: number;
  timestamp: Date;
  wasRight: boolean | null;
}
export interface SoundActivityResult {
  teamId: string;
  teamName: string;
  measurements: SoundMeasurement[];
  createdAt: Date;
}

// ─── Activity 3: Hand Fan ──────────────────────────────────────────────────
export interface FanDesign {
  id: string;
  designName: string;
  predictedBend: number;
  actualBend: number | null;
  distance: number;
  material: 'paper' | 'cardboard';
  notes: string;
  wasRight: boolean | null;
}
export interface HandFanActivityResult {
  teamId: string;
  teamName: string;
  designs: FanDesign[];
  createdAt: Date;
}

// ─── Activity 4: Earthquake ────────────────────────────────────────────────
export interface EarthquakeDesign {
  id: string;
  designName: string;
  foldCount: number;
  pillarCount: number;
  predictedMovement: string;
  peakMagnitude: number | null;
  notes: string;
  wasRight: boolean | null;
}
export interface EarthquakeActivityResult {
  teamId: string;
  teamName: string;
  designs: EarthquakeDesign[];
  createdAt: Date;
}

// ─── Activity 5: Stretch ───────────────────────────────────────────────────
export interface StretchAttempt {
  id: string;
  memberName: string;
  movementType: string;
  durationSeconds: number;
  peakRotationRate: number;
  averageSmoothness: number;
  predictedVibration: string;
  notes: string;
  timestamp: Date;
}
export interface StretchActivityResult {
  teamId: string;
  teamName: string;
  attempts: StretchAttempt[];
  createdAt: Date;
}

// ─── Activity 6: Reaction ──────────────────────────────────────────────────
export interface ReactionAttempt {
  id: string;
  memberName: string;
  phase: 'tap_dominant' | 'tap_non_dominant' | 'tracing';
  reactionTimeMs: number;
  accuracyPercent: number | null;
  timestamp: Date;
}
export interface ReactionActivityResult {
  teamId: string;
  teamName: string;
  attempts: ReactionAttempt[];
  createdAt: Date;
}

// ─── Activity 7: Breathing ─────────────────────────────────────────────────
export interface BreathingAttempt {
  id: string;
  memberName: string;
  exerciseType: string;
  exerciseLabel: string;
  predictedBpm: number;
  actualBpm: number;
  durationSeconds: number;
  timestamp: Date;
}
export interface BreathingActivityResult {
  teamId: string;
  teamName: string;
  attempts: BreathingAttempt[];
  createdAt: Date;
}
