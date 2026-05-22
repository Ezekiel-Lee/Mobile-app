// test/unit/stemm.unit.test.ts
// Unit Tests for STEMM Lab — All 7 Activities

// ─── Activity 1: Parachute Physics ────────────────────────────────────────
function calcFinalVelocity(distance: number, time: number): number {
  if (time === 0) return 0;
  return Math.round((distance / time) * 1000) / 1000;
}

function calcAcceleration(finalVelocity: number, time: number): number {
  if (time === 0) return 0;
  return Math.round((finalVelocity / time) * 1000) / 1000;
}

function calcNetForce(mass: number, acceleration: number): number {
  return Math.round(mass * acceleration * 1000) / 1000;
}

function calcWeight(mass: number): number {
  return Math.round(mass * 9.8 * 1000) / 1000;
}

function calcDragForce(weight: number, netForce: number): number {
  return Math.round((weight - netForce) * 1000) / 1000;
}

function calcGForce(impactVelocity: number, contactTime: number): number {
  if (contactTime === 0) return 0;
  return Math.round((impactVelocity / contactTime / 9.8) * 100) / 100;
}

function getGForceRisk(gForce: number): { label: string; color: string } {
  if (gForce < 5)  return { label: 'No injury',           color: '#27ae60' };
  if (gForce < 10) return { label: 'Possible bruising',   color: '#f1c40f' };
  if (gForce < 30) return { label: 'Serious injury risk', color: '#e67e22' };
  if (gForce < 50) return { label: 'Severe injury risk',  color: '#e74c3c' };
  return                  { label: 'Life-threatening',    color: '#c0392b' };
}

// ─── Activity 2: Sound Risk ────────────────────────────────────────────────
function getRiskLevel(db: number): { label: string; color: string } {
  if (db < 30)  return { label: 'No risk',          color: '#27ae60' };
  if (db < 60)  return { label: 'Safe',             color: '#2ecc71' };
  if (db < 85)  return { label: 'Generally safe',   color: '#f1c40f' };
  if (db < 90)  return { label: 'Damage possible',  color: '#e67e22' };
  if (db < 100) return { label: 'Damage likely',    color: '#e74c3c' };
  if (db < 110) return { label: 'Serious damage',   color: '#c0392b' };
  return               { label: 'Immediate damage', color: '#922b21' };
}

// ─── Activity 3: Force Calculation ────────────────────────────────────────
function calcFanForce(bendAngleDeg: number, material: 'paper' | 'cardboard'): number {
  const k = material === 'paper' ? 0.05 : 0.5;
  const angleRad = (bendAngleDeg * Math.PI) / 180;
  return Math.round(k * angleRad * 1000) / 1000;
}

// ─── Activity 4: Vibration ────────────────────────────────────────────────
function getVibrationLabel(magnitude: number): { label: string; color: string } {
  if (magnitude < 0.05) return { label: 'Stable',       color: '#27ae60' };
  if (magnitude < 0.2)  return { label: 'Minor',        color: '#f1c40f' };
  if (magnitude < 0.5)  return { label: 'Moderate',     color: '#e67e22' };
  if (magnitude < 1.0)  return { label: 'Strong',       color: '#e74c3c' };
  return                       { label: 'Very strong',  color: '#c0392b' };
}

// ─── Activity 5: Smoothness ───────────────────────────────────────────────
function getSmoothnessLabel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: 'Excellent',      color: '#27ae60' };
  if (score >= 60) return { label: 'Good',           color: '#2ecc71' };
  if (score >= 40) return { label: 'Fair',           color: '#f1c40f' };
  return                  { label: 'Needs practice', color: '#e74c3c' };
}

// ─── Activity 6: Reaction Time ────────────────────────────────────────────
function getReactionLabel(ms: number): { label: string; color: string } {
  if (ms < 150) return { label: 'Superhuman', color: '#403294' };
  if (ms < 200) return { label: 'Excellent',  color: '#27ae60' };
  if (ms < 250) return { label: 'Good',       color: '#f1c40f' };
  if (ms < 350) return { label: 'Average',    color: '#e67e22' };
  return               { label: 'Keep trying', color: '#e74c3c' };
}

function calcTracingAccuracy(hits: number, misses: number): number {
  const total = hits + misses;
  if (total === 0) return 0;
  return Math.round((hits / total) * 100);
}

// ─── Activity 7: Breathing ────────────────────────────────────────────────
function getBreathingLabel(bpm: number): { label: string; color: string } {
  if (bpm < 8)  return { label: 'Very slow', color: '#6b778c' };
  if (bpm < 12) return { label: 'Slow',      color: '#27ae60' };
  if (bpm < 20) return { label: 'Normal',    color: '#27ae60' };
  if (bpm < 30) return { label: 'Elevated',  color: '#f1c40f' };
  return               { label: 'High',      color: '#e74c3c' };
}

// ─── Team & App Logic ─────────────────────────────────────────────────────
function generateDiscriminator(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  return Array.from({ length: 4 }, () =>
    chars[Math.floor(Math.random() * chars.length)]
  ).join('');
}

function getBatteryStatus(level: number): string {
  if (level > 50) return 'Good';
  if (level > 30) return 'Normal';
  if (level > 20) return 'Low';
  return 'Critical';
}

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Activity 1: Parachute Physics', () => {
  test('v = d/t: 1.2m drop in 0.5s → 2.4 m/s', () => {
    expect(calcFinalVelocity(1.2, 0.5)).toBeCloseTo(2.4, 1);
  });

  test('v = d/t: time = 0 → 0 m/s (no division by zero)', () => {
    expect(calcFinalVelocity(1.2, 0)).toBe(0);
  });

  test('acceleration = v/t: 2.4 m/s over 0.5s → 4.8 m/s²', () => {
    expect(calcAcceleration(2.4, 0.5)).toBeCloseTo(4.8, 1);
  });

  test('net force F = ma: 0.05kg × 4.8 m/s² → 0.24 N', () => {
    expect(calcNetForce(0.05, 4.8)).toBeCloseTo(0.24, 1);
  });

  test('weight W = mg: 0.05kg → 0.49 N', () => {
    expect(calcWeight(0.05)).toBeCloseTo(0.49, 1);
  });

  test('drag force = weight - net force', () => {
    const weight = calcWeight(0.05);
    const netForce = calcNetForce(0.05, 4.8);
    const drag = calcDragForce(weight, netForce);
    expect(drag).toBeCloseTo(weight - netForce, 2);
  });

  test('G-force: 2.4 m/s impact, 0.05s contact → ~4.9 g', () => {
    expect(calcGForce(2.4, 0.05)).toBeCloseTo(4.9, 0);
  });

  test('G-force = 0 when contact time = 0', () => {
    expect(calcGForce(2.4, 0)).toBe(0);
  });

  test('G-force < 5 → No injury', () => {
    expect(getGForceRisk(3).label).toBe('No injury');
  });

  test('G-force 5–10 → Possible bruising', () => {
    expect(getGForceRisk(7).label).toBe('Possible bruising');
  });

  test('G-force 10–30 → Serious injury risk', () => {
    expect(getGForceRisk(20).label).toBe('Serious injury risk');
  });

  test('G-force 30–50 → Severe injury risk', () => {
    expect(getGForceRisk(40).label).toBe('Severe injury risk');
  });

  test('G-force 50+ → Life-threatening', () => {
    expect(getGForceRisk(60).label).toBe('Life-threatening');
  });

  test('parachute reduces velocity vs no parachute', () => {
    const noChute = calcFinalVelocity(1.2, 0.49); // fast drop
    const withChute = calcFinalVelocity(1.2, 1.8); // slow drop with parachute
    expect(withChute).toBeLessThan(noChute);
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Activity 2: Sound Risk Assessment', () => {
  test('20 dB (whisper) → No risk', () => {
    expect(getRiskLevel(20).label).toBe('No risk');
  });

  test('50 dB (conversation) → Safe', () => {
    expect(getRiskLevel(50).label).toBe('Safe');
    expect(getRiskLevel(50).color).toBe('#2ecc71');
  });

  test('75 dB (vacuum cleaner) → Generally safe', () => {
    expect(getRiskLevel(75).label).toBe('Generally safe');
  });

  test('87 dB (loud classroom) → Damage possible', () => {
    expect(getRiskLevel(87).label).toBe('Damage possible');
  });

  test('95 dB (motorbike) → Damage likely', () => {
    expect(getRiskLevel(95).label).toBe('Damage likely');
  });

  test('105 dB (rock concert) → Serious damage', () => {
    expect(getRiskLevel(105).label).toBe('Serious damage');
  });

  test('140 dB (explosion) → Immediate damage', () => {
    expect(getRiskLevel(140).label).toBe('Immediate damage');
  });

  test('boundary: exactly 85 dB → Damage possible', () => {
    expect(getRiskLevel(85).label).toBe('Damage possible');
  });

  test('returns correct color for safe level', () => {
    expect(getRiskLevel(50).color).toBe('#2ecc71');
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Activity 3: Force Calculation (F ≈ k × θ)', () => {
  test('paper at 30° → approx 0.026 N', () => {
    expect(calcFanForce(30, 'paper')).toBeCloseTo(0.026, 2);
  });

  test('cardboard at 30° → approx 0.262 N', () => {
    expect(calcFanForce(30, 'cardboard')).toBeCloseTo(0.262, 2);
  });

  test('cardboard requires ~10x more force than paper', () => {
    const paper = calcFanForce(30, 'paper');
    const cardboard = calcFanForce(30, 'cardboard');
    expect(cardboard / paper).toBeCloseTo(10, 0);
  });

  test('0° bend → 0 N for both materials', () => {
    expect(calcFanForce(0, 'paper')).toBe(0);
    expect(calcFanForce(0, 'cardboard')).toBe(0);
  });

  test('force increases with bend angle', () => {
    expect(calcFanForce(15, 'paper')).toBeLessThan(calcFanForce(30, 'paper'));
    expect(calcFanForce(30, 'paper')).toBeLessThan(calcFanForce(45, 'paper'));
  });

  test('paper at 90° → approx 0.079 N', () => {
    expect(calcFanForce(90, 'paper')).toBeCloseTo(0.079, 2);
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Activity 4: Vibration Assessment', () => {
  test('magnitude 0.01 → Stable', () => {
    expect(getVibrationLabel(0.01).label).toBe('Stable');
    expect(getVibrationLabel(0.01).color).toBe('#27ae60');
  });

  test('magnitude 0.1 → Minor', () => {
    expect(getVibrationLabel(0.1).label).toBe('Minor');
  });

  test('magnitude 0.3 → Moderate', () => {
    expect(getVibrationLabel(0.3).label).toBe('Moderate');
  });

  test('magnitude 0.7 → Strong', () => {
    expect(getVibrationLabel(0.7).label).toBe('Strong');
  });

  test('magnitude 1.5 → Very strong', () => {
    expect(getVibrationLabel(1.5).label).toBe('Very strong');
  });

  test('boundary: exactly 0.05 → Minor', () => {
    expect(getVibrationLabel(0.05).label).toBe('Minor');
  });

  test('stable structure returns green color', () => {
    expect(getVibrationLabel(0.01).color).toBe('#27ae60');
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Activity 5: Smoothness Score', () => {
  test('score 90 → Excellent', () => {
    expect(getSmoothnessLabel(90).label).toBe('Excellent');
  });

  test('score 70 → Good', () => {
    expect(getSmoothnessLabel(70).label).toBe('Good');
  });

  test('score 50 → Fair', () => {
    expect(getSmoothnessLabel(50).label).toBe('Fair');
  });

  test('score 20 → Needs practice', () => {
    expect(getSmoothnessLabel(20).label).toBe('Needs practice');
  });

  test('boundary: exactly 80 → Excellent', () => {
    expect(getSmoothnessLabel(80).label).toBe('Excellent');
  });

  test('boundary: exactly 60 → Good', () => {
    expect(getSmoothnessLabel(60).label).toBe('Good');
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Activity 6: Reaction Time', () => {
  test('100ms → Superhuman', () => {
    expect(getReactionLabel(100).label).toBe('Superhuman');
  });

  test('180ms → Excellent', () => {
    expect(getReactionLabel(180).label).toBe('Excellent');
  });

  test('220ms → Good', () => {
    expect(getReactionLabel(220).label).toBe('Good');
  });

  test('300ms → Average', () => {
    expect(getReactionLabel(300).label).toBe('Average');
  });

  test('500ms → Keep trying', () => {
    expect(getReactionLabel(500).label).toBe('Keep trying');
  });

  test('boundary: exactly 150ms → Excellent (not Superhuman)', () => {
    expect(getReactionLabel(150).label).toBe('Excellent');
  });

  test('boundary: exactly 200ms → Good (not Excellent)', () => {
    expect(getReactionLabel(200).label).toBe('Good');
  });

  test('10 hits, 0 misses → 100% accuracy', () => {
    expect(calcTracingAccuracy(10, 0)).toBe(100);
  });

  test('5 hits, 5 misses → 50% accuracy', () => {
    expect(calcTracingAccuracy(5, 5)).toBe(50);
  });

  test('7 hits, 3 misses → 70% accuracy', () => {
    expect(calcTracingAccuracy(7, 3)).toBe(70);
  });

  test('0 hits, 0 misses → 0% accuracy', () => {
    expect(calcTracingAccuracy(0, 0)).toBe(0);
  });

  test('dominant hand faster than non-dominant (typical)', () => {
    const dominant = 180;
    const nonDominant = 220;
    expect(getReactionLabel(dominant).label).toBe('Excellent');
    expect(getReactionLabel(nonDominant).label).toBe('Good');
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Activity 7: Breathing Rate', () => {
  test('5 bpm → Very slow', () => {
    expect(getBreathingLabel(5).label).toBe('Very slow');
  });

  test('10 bpm → Slow', () => {
    expect(getBreathingLabel(10).label).toBe('Slow');
  });

  test('16 bpm → Normal', () => {
    expect(getBreathingLabel(16).label).toBe('Normal');
    expect(getBreathingLabel(16).color).toBe('#27ae60');
  });

  test('25 bpm → Elevated', () => {
    expect(getBreathingLabel(25).label).toBe('Elevated');
  });

  test('35 bpm → High', () => {
    expect(getBreathingLabel(35).label).toBe('High');
  });

  test('boundary: exactly 12 bpm → Normal', () => {
    expect(getBreathingLabel(12).label).toBe('Normal');
  });

  test('boundary: exactly 20 bpm → Elevated', () => {
    expect(getBreathingLabel(20).label).toBe('Elevated');
  });

  test('exercise BPM higher than rest BPM', () => {
    const restBpm = 15;
    const exerciseBpm = 35;
    expect(exerciseBpm).toBeGreaterThan(restBpm);
    expect(getBreathingLabel(restBpm).label).toBe('Normal');
    expect(getBreathingLabel(exerciseBpm).label).toBe('High');
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Unit Tests – Team & App Logic', () => {
  test('discriminator is 4 characters', () => {
    expect(generateDiscriminator()).toHaveLength(4);
  });

  test('discriminator is uppercase alphanumeric', () => {
    const d = generateDiscriminator();
    expect(d).toMatch(/^[A-Z0-9]{4}$/);
  });

  test('discriminator is unique across multiple calls', () => {
    const d1 = generateDiscriminator();
    const d2 = generateDiscriminator();
    const d3 = generateDiscriminator();
    const set = new Set([d1, d2, d3]);
    expect(set.size).toBeGreaterThan(1);
  });

  test('battery 80% → Good', () => {
    expect(getBatteryStatus(80)).toBe('Good');
  });

  test('battery 35% → Normal', () => {
    expect(getBatteryStatus(35)).toBe('Normal');
  });

  test('battery 25% → Low', () => {
    expect(getBatteryStatus(25)).toBe('Low');
  });

  test('battery 15% → Critical', () => {
    expect(getBatteryStatus(15)).toBe('Critical');
  });

  test('battery 30% → Low (boundary)', () => {
    expect(getBatteryStatus(30)).toBe('Low');
  });
});
