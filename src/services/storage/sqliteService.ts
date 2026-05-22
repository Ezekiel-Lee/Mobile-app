// src/services/storage/sqliteService.ts
import * as SQLite from 'expo-sqlite';
import {
  Team, ParachuteAttempt, SoundMeasurement, FanDesign,
  EarthquakeDesign, StretchAttempt, ReactionAttempt, BreathingAttempt,
} from '../../types';

const db = SQLite.openDatabaseSync('stemmlab.db');

export function initDatabase(): void {
  db.execSync(`
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY, teamName TEXT NOT NULL,
      memberNames TEXT NOT NULL, gradeLevel TEXT NOT NULL,
      discriminator TEXT NOT NULL, createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS parachute_attempts (
      id TEXT PRIMARY KEY, teamId TEXT NOT NULL,
      designName TEXT NOT NULL, dropHeight REAL NOT NULL,
      toyMassG REAL NOT NULL, predictedTime REAL NOT NULL,
      actualFallTime REAL NOT NULL, contactTime REAL NOT NULL,
      bounces INTEGER NOT NULL, finalVelocity REAL NOT NULL,
      acceleration REAL NOT NULL, netForce REAL NOT NULL,
      weight REAL NOT NULL, dragForce REAL NOT NULL,
      gForce REAL NOT NULL, notes TEXT,
      timestamp TEXT NOT NULL, synced INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS sound_measurements (
      id TEXT PRIMARY KEY, teamId TEXT NOT NULL, action TEXT NOT NULL,
      prediction TEXT, decibels REAL NOT NULL, latitude REAL NOT NULL,
      longitude REAL NOT NULL, timestamp TEXT NOT NULL,
      wasRight INTEGER, synced INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS fan_designs (
      id TEXT PRIMARY KEY, teamId TEXT NOT NULL, designName TEXT NOT NULL,
      predictedBend REAL NOT NULL, actualBend REAL, distance REAL NOT NULL,
      material TEXT NOT NULL, notes TEXT, wasRight INTEGER, synced INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS earthquake_designs (
      id TEXT PRIMARY KEY, teamId TEXT NOT NULL, designName TEXT NOT NULL,
      foldCount INTEGER NOT NULL, pillarCount INTEGER NOT NULL,
      predictedMovement TEXT NOT NULL, peakMagnitude REAL,
      notes TEXT, wasRight INTEGER, synced INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS stretch_attempts (
      id TEXT PRIMARY KEY, teamId TEXT NOT NULL, memberName TEXT NOT NULL,
      movementType TEXT NOT NULL, durationSeconds INTEGER NOT NULL,
      peakRotationRate REAL NOT NULL, averageSmoothness REAL NOT NULL,
      predictedVibration TEXT NOT NULL, notes TEXT,
      timestamp TEXT NOT NULL, synced INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS reaction_attempts (
      id TEXT PRIMARY KEY, teamId TEXT NOT NULL, memberName TEXT NOT NULL,
      phase TEXT NOT NULL, reactionTimeMs INTEGER NOT NULL,
      accuracyPercent REAL, timestamp TEXT NOT NULL, synced INTEGER DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS breathing_attempts (
      id TEXT PRIMARY KEY, teamId TEXT NOT NULL, memberName TEXT NOT NULL,
      exerciseType TEXT NOT NULL, exerciseLabel TEXT NOT NULL,
      predictedBpm REAL NOT NULL, actualBpm REAL NOT NULL,
      durationSeconds INTEGER NOT NULL, timestamp TEXT NOT NULL,
      synced INTEGER DEFAULT 0
    );
  `);
}

// ─── Team ──────────────────────────────────────────────────────────────────
export function saveTeamLocal(team: Team): void {
  db.runSync(
    `INSERT OR REPLACE INTO teams (id, teamName, memberNames, gradeLevel, discriminator, createdAt)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [team.id, team.teamName, JSON.stringify(team.memberNames),
     team.gradeLevel, team.discriminator, new Date().toISOString()]
  );
}

export function getTeamLocal(): Team | null {
  const row = db.getFirstSync<any>(`SELECT * FROM teams ORDER BY createdAt DESC LIMIT 1`);
  if (!row) return null;
  return { ...row, memberNames: JSON.parse(row.memberNames) };
}

// ─── Activity 1: Parachute ─────────────────────────────────────────────────
export function saveParachuteAttemptLocal(teamId: string, a: ParachuteAttempt): void {
  db.runSync(
    `INSERT OR REPLACE INTO parachute_attempts
     (id, teamId, designName, dropHeight, toyMassG, predictedTime,
      actualFallTime, contactTime, bounces, finalVelocity,
      acceleration, netForce, weight, dragForce, gForce, notes, timestamp, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [a.id, teamId, a.designName, a.dropHeight, a.toyMassG, a.predictedTime,
     a.actualFallTime, a.contactTime, a.bounces ? 1 : 0, a.finalVelocity,
     a.acceleration, a.netForce, a.weight, a.dragForce, a.gForce,
     a.notes ?? '', a.timestamp.toISOString()]
  );
}

export function getUnsyncedParachuteAttempts(): ParachuteAttempt[] {
  return db.getAllSync<any>(`SELECT * FROM parachute_attempts WHERE synced = 0`).map(r => ({
    ...r, timestamp: new Date(r.timestamp), bounces: r.bounces === 1,
  }));
}

export function markParachuteAttemptSynced(id: string): void {
  db.runSync(`UPDATE parachute_attempts SET synced = 1 WHERE id = ?`, [id]);
}

// ─── Activity 2: Sound ─────────────────────────────────────────────────────
export function saveSoundMeasurementLocal(teamId: string, m: SoundMeasurement): void {
  db.runSync(
    `INSERT OR REPLACE INTO sound_measurements
     (id, teamId, action, prediction, decibels, latitude, longitude, timestamp, wasRight, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [m.id, teamId, m.action, m.prediction ?? '', m.decibels,
     m.latitude, m.longitude, m.timestamp.toISOString(),
     m.wasRight === null ? null : m.wasRight ? 1 : 0]
  );
}

export function getSoundMeasurementsLocal(teamId: string): SoundMeasurement[] {
  return db.getAllSync<any>(
    `SELECT * FROM sound_measurements WHERE teamId = ? ORDER BY timestamp DESC`, [teamId]
  ).map(r => ({ ...r, timestamp: new Date(r.timestamp), wasRight: r.wasRight === null ? null : r.wasRight === 1 }));
}

export function getUnsyncedSoundMeasurements(): SoundMeasurement[] {
  return db.getAllSync<any>(`SELECT * FROM sound_measurements WHERE synced = 0`).map(r => ({
    ...r, timestamp: new Date(r.timestamp), wasRight: r.wasRight === null ? null : r.wasRight === 1,
  }));
}

export function markSoundMeasurementSynced(id: string): void {
  db.runSync(`UPDATE sound_measurements SET synced = 1 WHERE id = ?`, [id]);
}

// ─── Activity 3: Fan ───────────────────────────────────────────────────────
export function saveFanDesignLocal(teamId: string, d: FanDesign): void {
  db.runSync(
    `INSERT OR REPLACE INTO fan_designs
     (id, teamId, designName, predictedBend, actualBend, distance, material, notes, wasRight, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [d.id, teamId, d.designName, d.predictedBend, d.actualBend ?? null,
     d.distance, d.material, d.notes ?? '',
     d.wasRight === null ? null : d.wasRight ? 1 : 0]
  );
}

export function getFanDesignsLocal(teamId: string): FanDesign[] {
  return db.getAllSync<any>(
    `SELECT * FROM fan_designs WHERE teamId = ? ORDER BY rowid ASC`, [teamId]
  ).map(r => ({ ...r, wasRight: r.wasRight === null ? null : r.wasRight === 1 }));
}

export function getUnsyncedFanDesigns(): FanDesign[] {
  return db.getAllSync<any>(`SELECT * FROM fan_designs WHERE synced = 0`).map(r => ({
    ...r, wasRight: r.wasRight === null ? null : r.wasRight === 1,
  }));
}

export function markFanDesignSynced(id: string): void {
  db.runSync(`UPDATE fan_designs SET synced = 1 WHERE id = ?`, [id]);
}

// ─── Activity 4: Earthquake ────────────────────────────────────────────────
export function saveEarthquakeDesignLocal(teamId: string, d: EarthquakeDesign): void {
  db.runSync(
    `INSERT OR REPLACE INTO earthquake_designs
     (id, teamId, designName, foldCount, pillarCount, predictedMovement, peakMagnitude, notes, wasRight, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [d.id, teamId, d.designName, d.foldCount, d.pillarCount,
     d.predictedMovement, d.peakMagnitude ?? null, d.notes ?? '',
     d.wasRight === null ? null : d.wasRight ? 1 : 0]
  );
}

export function getEarthquakeDesignsLocal(teamId: string): EarthquakeDesign[] {
  return db.getAllSync<any>(
    `SELECT * FROM earthquake_designs WHERE teamId = ? ORDER BY rowid ASC`, [teamId]
  ).map(r => ({ ...r, wasRight: r.wasRight === null ? null : r.wasRight === 1 }));
}

export function getUnsyncedEarthquakeDesigns(): EarthquakeDesign[] {
  return db.getAllSync<any>(`SELECT * FROM earthquake_designs WHERE synced = 0`).map(r => ({
    ...r, wasRight: r.wasRight === null ? null : r.wasRight === 1,
  }));
}

export function markEarthquakeDesignSynced(id: string): void {
  db.runSync(`UPDATE earthquake_designs SET synced = 1 WHERE id = ?`, [id]);
}

// ─── Activity 5: Stretch ───────────────────────────────────────────────────
export function saveStretchAttemptLocal(teamId: string, a: StretchAttempt): void {
  db.runSync(
    `INSERT OR REPLACE INTO stretch_attempts
     (id, teamId, memberName, movementType, durationSeconds, peakRotationRate,
      averageSmoothness, predictedVibration, notes, timestamp, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [a.id, teamId, a.memberName, a.movementType, a.durationSeconds,
     a.peakRotationRate, a.averageSmoothness, a.predictedVibration,
     a.notes ?? '', a.timestamp.toISOString()]
  );
}

export function getStretchAttemptsLocal(teamId: string): StretchAttempt[] {
  return db.getAllSync<any>(
    `SELECT * FROM stretch_attempts WHERE teamId = ? ORDER BY timestamp ASC`, [teamId]
  ).map(r => ({ ...r, timestamp: new Date(r.timestamp) }));
}

export function getUnsyncedStretchAttempts(): StretchAttempt[] {
  return db.getAllSync<any>(`SELECT * FROM stretch_attempts WHERE synced = 0`).map(r => ({
    ...r, timestamp: new Date(r.timestamp),
  }));
}

export function markStretchAttemptSynced(id: string): void {
  db.runSync(`UPDATE stretch_attempts SET synced = 1 WHERE id = ?`, [id]);
}

// ─── Activity 6: Reaction ──────────────────────────────────────────────────
export function saveReactionAttemptLocal(teamId: string, a: ReactionAttempt): void {
  db.runSync(
    `INSERT OR REPLACE INTO reaction_attempts
     (id, teamId, memberName, phase, reactionTimeMs, accuracyPercent, timestamp, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
    [a.id, teamId, a.memberName, a.phase, a.reactionTimeMs,
     a.accuracyPercent ?? null, a.timestamp.toISOString()]
  );
}

export function getReactionAttemptsLocal(teamId: string): ReactionAttempt[] {
  return db.getAllSync<any>(
    `SELECT * FROM reaction_attempts WHERE teamId = ? ORDER BY timestamp ASC`, [teamId]
  ).map(r => ({ ...r, timestamp: new Date(r.timestamp) }));
}

export function getUnsyncedReactionAttempts(): ReactionAttempt[] {
  return db.getAllSync<any>(`SELECT * FROM reaction_attempts WHERE synced = 0`).map(r => ({
    ...r, timestamp: new Date(r.timestamp),
  }));
}

export function markReactionAttemptSynced(id: string): void {
  db.runSync(`UPDATE reaction_attempts SET synced = 1 WHERE id = ?`, [id]);
}

// ─── Activity 7: Breathing ─────────────────────────────────────────────────
export function saveBreathingAttemptLocal(teamId: string, a: BreathingAttempt): void {
  db.runSync(
    `INSERT OR REPLACE INTO breathing_attempts
     (id, teamId, memberName, exerciseType, exerciseLabel, predictedBpm,
      actualBpm, durationSeconds, timestamp, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [a.id, teamId, a.memberName, a.exerciseType, a.exerciseLabel,
     a.predictedBpm, a.actualBpm, a.durationSeconds, a.timestamp.toISOString()]
  );
}

export function getBreathingAttemptsLocal(teamId: string): BreathingAttempt[] {
  return db.getAllSync<any>(
    `SELECT * FROM breathing_attempts WHERE teamId = ? ORDER BY timestamp ASC`, [teamId]
  ).map(r => ({ ...r, timestamp: new Date(r.timestamp) }));
}

export function getUnsyncedBreathingAttempts(): BreathingAttempt[] {
  return db.getAllSync<any>(`SELECT * FROM breathing_attempts WHERE synced = 0`).map(r => ({
    ...r, timestamp: new Date(r.timestamp),
  }));
}

export function markBreathingAttemptSynced(id: string): void {
  db.runSync(`UPDATE breathing_attempts SET synced = 1 WHERE id = ?`, [id]);
}
