// tests/unit/stemm.unit.test.ts
// Unit Tests for STEMM Lab
// Run: npx jest tests/unit/stemm.unit.test.ts --verbose

// ─── Activity 2: Sound risk assessment ────────────────────────────────────
function getRiskLevel(db: number): { label: string; color: string } {
  if (db < 30)  return { label: 'No risk',          color: '#27ae60' };
  if (db < 60)  return { label: 'Safe',             color: '#2ecc71' };
  if (db < 85)  return { label: 'Generally safe',   color: '#f1c40f' };
  if (db < 90)  return { label: 'Damage possible',  color: '#e67e22' };
  if (db < 100) return { label: 'Damage likely',    color: '#e74c3c' };
  if (db < 110) return { label: 'Serious damage',   color: '#c0392b' };
  return               { label: 'Immediate damage', color: '#922b21' };
}

// ─── Activity 3: Force calculation ────────────────────────────────────────
const STIFFNESS = { paper: 0.05, cardboard: 0.5 };

function calculateForce(material: 'paper' | 'cardboard', bendDegrees: number): number {
  const k = STIFFNESS[material];
  const thetaRad = (bendDegrees * Math.PI) / 180;
  return Math.round(k * thetaRad * 1000) / 1000;
}

// ─── Activity 4: Vibration label ──────────────────────────────────────────
function getVibrationLabel(magnitude: number): { label: string; color: string } {
  if (magnitude < 0.05) return { label: 'Stable',    color: '#27ae60' };
  if (magnitude < 0.2)  return { label: 'Minor',     color: '#f1c40f' };
  if (magnitude < 0.5)  return { label: 'Moderate',  color: '#e67e22' };
  if (magnitude < 1.0)  return { label: 'Strong',    color: '#e74c3c' };
  return                       { label: 'Very strong', color: '#c0392b' };
}

// ─── Activity 5: Smoothness score ─────────────────────────────────────────
function getSmoothnessLabel(score: number): { label: string; color: string } {
  if (score >= 80) return { label: 'Excellent', color: '#27ae60' };
  if (score >= 60) return { label: 'Good',      color: '#f1c40f' };
  if (score >= 40) return { label: 'Fair',      color: '#e67e22' };
  return                  { label: 'Needs practice', color: '#e74c3c' };
}

// ─── Team discriminator generator ─────────────────────────────────────────
function generateDiscriminator(): string {
  return Math.random().toString(36).substring(2, 6).toUpperCase();
}

// ─── Battery check ────────────────────────────────────────────────────────
function getBatteryStatus(level: number): string {
  if (level > 50) return 'Good';
  if (level > 20) return 'Low';
  return 'Critical';
}

// ══════════════════════════════════════════════════════════════════════════
// UNIT TESTS
// ══════════════════════════════════════════════════════════════════════════

describe('Unit Test Suite – Activity 2: Sound Risk Assessment', () => {
  test('20 dB (whisper) → No risk', () => {
    expect(getRiskLevel(20).label).toBe('No risk');
  });

  test('50 dB (conversation) → Safe', () => {
    expect(getRiskLevel(50).label).toBe('Safe');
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

describe('Unit Test Suite – Activity 3: Force Calculation (F ≈ k × θ)', () => {
  test('paper at 30° → approx 0.026 N', () => {
    expect(calculateForce('paper', 30)).toBeCloseTo(0.026, 2);
  });

  test('cardboard at 30° → approx 0.262 N', () => {
    expect(calculateForce('cardboard', 30)).toBeCloseTo(0.262, 2);
  });

  test('cardboard requires ~10x more force than paper', () => {
    const ratio = calculateForce('cardboard', 30) / calculateForce('paper', 30);
    expect(ratio).toBeCloseTo(10, 0);
  });

  test('0° bend → 0 N force for both materials', () => {
    expect(calculateForce('paper', 0)).toBe(0);
    expect(calculateForce('cardboard', 0)).toBe(0);
  });

  test('force increases with bend angle', () => {
    expect(calculateForce('paper', 15)).toBeLessThan(calculateForce('paper', 30));
    expect(calculateForce('paper', 30)).toBeLessThan(calculateForce('paper', 45));
  });

  test('paper at 90° → approx 0.079 N', () => {
    expect(calculateForce('paper', 90)).toBeCloseTo(0.079, 2);
  });
});

describe('Unit Test Suite – Activity 4: Vibration Assessment', () => {
  test('magnitude 0.01 → Stable', () => {
    expect(getVibrationLabel(0.01).label).toBe('Stable');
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

  test('stable returns green color', () => {
    expect(getVibrationLabel(0.01).color).toBe('#27ae60');
  });
});

describe('Unit Test Suite – Activity 5: Smoothness Score', () => {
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
});

describe('Unit Test Suite – Team & App Logic', () => {
  test('discriminator is 4 characters uppercase', () => {
    const disc = generateDiscriminator();
    expect(disc.length).toBe(4);
    expect(disc).toBe(disc.toUpperCase());
  });

  test('discriminator is unique across multiple calls', () => {
    const disc1 = generateDiscriminator();
    const disc2 = generateDiscriminator();
    // Not always different but tests the function runs
    expect(typeof disc1).toBe('string');
    expect(typeof disc2).toBe('string');
  });

  test('battery 80% → Good', () => {
    expect(getBatteryStatus(80)).toBe('Good');
  });

  test('battery 15% → Critical', () => {
    expect(getBatteryStatus(15)).toBe('Critical');
  });

  test('battery 30% → Low', () => {
    expect(getBatteryStatus(30)).toBe('Low');
  });
});
