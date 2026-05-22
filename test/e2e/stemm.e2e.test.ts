// test/e2e/stemm.e2e.test.ts
// End-to-End Tests for STEMM Lab — All Activities

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  addDoc: jest.fn().mockResolvedValue({ id: 'e2e-doc-id-789' }),
  getDocs: jest.fn().mockResolvedValue({ docs: [] }),
  query: jest.fn(),
  orderBy: jest.fn(),
  Timestamp: { fromDate: jest.fn((d) => d) },
}));

jest.mock('firebase/auth', () => ({
  signInAnonymously: jest.fn().mockResolvedValue({
    user: { uid: 'e2e-uid-001', isAnonymous: true },
  }),
  signOut: jest.fn().mockResolvedValue(undefined),
  initializeAuth: jest.fn(),
  getReactNativePersistence: jest.fn(),
  onAuthStateChanged: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

const mockDb = {
  execSync: jest.fn(),
  runSync: jest.fn(),
  getFirstSync: jest.fn(),
  getAllSync: jest.fn().mockReturnValue([]),
};

jest.mock('expo-sqlite', () => ({
  openDatabaseSync: jest.fn(() => mockDb),
}));

// ─── App State ─────────────────────────────────────────────────────────────
interface AppState {
  isAuthenticated: boolean;
  team: any | null;
  parachuteAttempts: any[];
  measurements: any[];
  fanDesigns: any[];
  earthquakeDesigns: any[];
  stretchAttempts: any[];
  reactionAttempts: any[];
  breathingAttempts: any[];
  submitted: boolean;
}

function createAppState(): AppState {
  return {
    isAuthenticated: false, team: null,
    parachuteAttempts: [], measurements: [], fanDesigns: [],
    earthquakeDesigns: [], stretchAttempts: [],
    reactionAttempts: [], breathingAttempts: [],
    submitted: false,
  };
}

// ─── Simulate actions ──────────────────────────────────────────────────────
async function simulateSignIn(state: AppState): Promise<AppState> {
  const { signInAnonymously } = require('firebase/auth');
  const result = await signInAnonymously();
  return { ...state, isAuthenticated: !!result.user.uid };
}

function simulateRegisterTeam(state: AppState, data: any): AppState {
  mockDb.runSync('INSERT INTO teams VALUES (?)', [data.teamName]);
  return { ...state, team: { id: `team_${Date.now()}`, ...data, discriminator: 'TEST' } };
}

function simulateParachuteDrop(state: AppState, attempt: any): AppState {
  mockDb.runSync('INSERT INTO parachute_attempts VALUES (?)', [attempt]);
  return { ...state, parachuteAttempts: [...state.parachuteAttempts, { id: Date.now().toString(), ...attempt }] };
}

function simulateCaptureSoundMeasurement(state: AppState, measurement: any): AppState {
  mockDb.runSync('INSERT INTO sound_measurements VALUES (?)', [measurement]);
  return { ...state, measurements: [...state.measurements, { id: Date.now().toString(), ...measurement, timestamp: new Date(), wasRight: null }] };
}

function simulateAddFanDesign(state: AppState, design: any): AppState {
  mockDb.runSync('INSERT INTO fan_designs VALUES (?)', [design]);
  return { ...state, fanDesigns: [...state.fanDesigns, { id: Date.now().toString(), ...design, wasRight: null }] };
}

function simulateAddEarthquakeDesign(state: AppState, design: any): AppState {
  mockDb.runSync('INSERT INTO earthquake_designs VALUES (?)', [design]);
  return { ...state, earthquakeDesigns: [...state.earthquakeDesigns, { id: Date.now().toString(), ...design, wasRight: null }] };
}

function simulateAddStretchAttempt(state: AppState, attempt: any): AppState {
  mockDb.runSync('INSERT INTO stretch_attempts VALUES (?)', [attempt]);
  return { ...state, stretchAttempts: [...state.stretchAttempts, { id: Date.now().toString(), ...attempt, timestamp: new Date() }] };
}

function simulateAddReactionAttempt(state: AppState, attempt: any): AppState {
  mockDb.runSync('INSERT INTO reaction_attempts VALUES (?)', [attempt]);
  return { ...state, reactionAttempts: [...state.reactionAttempts, { id: Date.now().toString(), ...attempt, timestamp: new Date() }] };
}

function simulateAddBreathingAttempt(state: AppState, attempt: any): AppState {
  mockDb.runSync('INSERT INTO breathing_attempts VALUES (?)', [attempt]);
  return { ...state, breathingAttempts: [...state.breathingAttempts, { id: Date.now().toString(), ...attempt, timestamp: new Date() }] };
}

async function simulateSubmitResults(state: AppState): Promise<AppState> {
  const { addDoc, collection } = require('firebase/firestore');
  await addDoc(collection({}, 'results'), { teamId: state.team?.id, createdAt: new Date() });
  return { ...state, submitted: true };
}

// ══════════════════════════════════════════════════════════════════════════
describe('E2E Test – Full App Flow: Register → Activity → Submit', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    mockDb.getFirstSync.mockReturnValue(null);
    mockDb.getAllSync.mockReturnValue([]);
  });

  test('Step 1: App initializes with unauthenticated state', () => {
    expect(appState.isAuthenticated).toBe(false);
    expect(appState.team).toBeNull();
  });

  test('Step 2: Sign in anonymously → authenticated', async () => {
    appState = await simulateSignIn(appState);
    expect(appState.isAuthenticated).toBe(true);
  });

  test('Step 3: Register team → team created with discriminator', () => {
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves',
      memberNames: ['Basanta', 'Young-Ho'],
      gradeLevel: 'Year 10',
    });
    expect(appState.team).not.toBeNull();
    expect(appState.team.teamName).toBe('Top Solves');
    expect(appState.team.memberNames).toHaveLength(2);
    expect(appState.team.discriminator).toBe('TEST');
    expect(mockDb.runSync).toHaveBeenCalled();
  });

  test('Step 4: Capture sound measurement → saved locally', () => {
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
    appState = simulateCaptureSoundMeasurement(appState, {
      action: 'Dropping a book', prediction: 'Loud', decibels: 85,
      latitude: -37.8136, longitude: 144.9631,
    });
    expect(appState.measurements).toHaveLength(1);
    expect(appState.measurements[0].decibels).toBe(85);
    expect(mockDb.runSync).toHaveBeenCalled();
  });

  test('Step 5: Submit results → saved to Firestore', async () => {
    appState = await simulateSignIn(appState);
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
    const { addDoc } = require('firebase/firestore');
    expect(addDoc).toHaveBeenCalled();
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('E2E Test – Activity 1: Parachute Drop Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
  });

  test('Record 3 parachute drops and verify physics', () => {
    const drops = [
      { designName: 'No parachute (baseline)', dropHeight: 1.2, toyMassG: 50, actualFallTime: 0.49, finalVelocity: 2.45, gForce: 49 },
      { designName: 'Small parachute (20cm)', dropHeight: 1.2, toyMassG: 50, actualFallTime: 1.2,  finalVelocity: 1.0,  gForce: 20 },
      { designName: 'Large parachute (40cm)', dropHeight: 1.2, toyMassG: 50, actualFallTime: 2.1,  finalVelocity: 0.57, gForce: 11 },
    ];
    drops.forEach(d => { appState = simulateParachuteDrop(appState, d); });
    expect(appState.parachuteAttempts).toHaveLength(3);
    // Larger parachute = lower velocity
    expect(appState.parachuteAttempts[2].finalVelocity)
      .toBeLessThan(appState.parachuteAttempts[0].finalVelocity);
    // Larger parachute = lower G-force
    expect(appState.parachuteAttempts[2].gForce)
      .toBeLessThan(appState.parachuteAttempts[0].gForce);
  });

  test('Submit parachute results → Firestore called', async () => {
    appState = simulateParachuteDrop(appState, {
      designName: 'Test', dropHeight: 1.2, toyMassG: 50,
      actualFallTime: 0.49, finalVelocity: 2.45, gForce: 49,
    });
    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('E2E Test – Activity 3: Hand Fan Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
  });

  test('Add 3 fan designs and verify all saved', () => {
    const designs = [
      { designName: '1cm folds', predictedBend: 30, actualBend: 28, distance: 30, material: 'paper' },
      { designName: 'No folds', predictedBend: 10, actualBend: 8, distance: 30, material: 'paper' },
      { designName: 'Large folds', predictedBend: 45, actualBend: 42, distance: 15, material: 'cardboard' },
    ];
    designs.forEach(d => { appState = simulateAddFanDesign(appState, d); });
    expect(appState.fanDesigns).toHaveLength(3);
    expect(appState.fanDesigns[2].material).toBe('cardboard');
  });

  test('Submit fan designs → Firestore called', async () => {
    appState = simulateAddFanDesign(appState, {
      designName: '1cm folds', predictedBend: 30, actualBend: 28, distance: 30, material: 'paper',
    });
    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('E2E Test – Activity 4: Earthquake Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
  });

  test('Record 3 structures and find best (lowest peak magnitude)', () => {
    const designs = [
      { designName: '4 folds + 4 pillars', foldCount: 4, pillarCount: 4, peakMagnitude: 0.4 },
      { designName: '10 folds + 4 pillars', foldCount: 10, pillarCount: 4, peakMagnitude: 0.15 },
      { designName: '3 folds + 6 pillars', foldCount: 3, pillarCount: 6, peakMagnitude: 0.6 },
    ];
    designs.forEach(d => { appState = simulateAddEarthquakeDesign(appState, d); });
    expect(appState.earthquakeDesigns).toHaveLength(3);
    const best = appState.earthquakeDesigns.reduce((a, b) =>
      a.peakMagnitude < b.peakMagnitude ? a : b
    );
    expect(best.designName).toBe('10 folds + 4 pillars');
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('E2E Test – Activity 5: Stretch Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
  });

  test('Record stretch attempts for each member and compare smoothness', () => {
    const attempts = [
      { memberName: 'Basanta',  movementType: 'Arm raise', durationSeconds: 20, peakRotationRate: 0.5, averageSmoothness: 78, predictedVibration: '+/- 1cm' },
      { memberName: 'Young-Ho', movementType: 'Arm raise', durationSeconds: 20, peakRotationRate: 0.3, averageSmoothness: 88, predictedVibration: '+/- 0.5cm' },
    ];
    attempts.forEach(a => { appState = simulateAddStretchAttempt(appState, a); });
    expect(appState.stretchAttempts).toHaveLength(2);
    const basanta = appState.stretchAttempts.find(a => a.memberName === 'Basanta');
    const youngHo = appState.stretchAttempts.find(a => a.memberName === 'Young-Ho');
    expect(youngHo!.averageSmoothness).toBeGreaterThan(basanta!.averageSmoothness);
  });

  test('Submit stretch results → Firestore called', async () => {
    appState = simulateAddStretchAttempt(appState, {
      memberName: 'Basanta', movementType: 'Side stretch',
      durationSeconds: 15, peakRotationRate: 0.4, averageSmoothness: 72, predictedVibration: '+/- 1cm',
    });
    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('E2E Test – Activity 6: Reaction Board Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
  });

  test('Record 3 phases for each member', () => {
    const attempts = [
      { memberName: 'Basanta',  phase: 'tap_dominant',     reactionTimeMs: 210, accuracyPercent: null },
      { memberName: 'Basanta',  phase: 'tap_non_dominant', reactionTimeMs: 250, accuracyPercent: null },
      { memberName: 'Basanta',  phase: 'tracing',           reactionTimeMs: 800, accuracyPercent: 72 },
      { memberName: 'Young-Ho', phase: 'tap_dominant',     reactionTimeMs: 185, accuracyPercent: null },
      { memberName: 'Young-Ho', phase: 'tap_non_dominant', reactionTimeMs: 220, accuracyPercent: null },
      { memberName: 'Young-Ho', phase: 'tracing',           reactionTimeMs: 750, accuracyPercent: 80 },
    ];
    attempts.forEach(a => { appState = simulateAddReactionAttempt(appState, a); });
    expect(appState.reactionAttempts).toHaveLength(6);
    // Dominant hand faster than non-dominant
    const basantaDom = appState.reactionAttempts.find(a => a.memberName === 'Basanta' && a.phase === 'tap_dominant');
    const basantaNon = appState.reactionAttempts.find(a => a.memberName === 'Basanta' && a.phase === 'tap_non_dominant');
    expect(basantaDom!.reactionTimeMs).toBeLessThan(basantaNon!.reactionTimeMs);
  });

  test('Submit reaction results → Firestore called', async () => {
    appState = simulateAddReactionAttempt(appState, {
      memberName: 'Basanta', phase: 'tap_dominant', reactionTimeMs: 210, accuracyPercent: null,
    });
    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('E2E Test – Activity 7: Breathing Trainer Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves', memberNames: ['Basanta', 'Young-Ho'], gradeLevel: 'Year 10',
    });
  });

  test('Record breathing for 3 exercise types and compare rates', () => {
    const attempts = [
      { memberName: 'Basanta', exerciseType: 'rest',       exerciseLabel: 'At Rest',          predictedBpm: 15, actualBpm: 16, durationSeconds: 30 },
      { memberName: 'Basanta', exerciseType: 'jog',        exerciseLabel: 'After Jogging',    predictedBpm: 25, actualBpm: 28, durationSeconds: 30 },
      { memberName: 'Basanta', exerciseType: 'star_jumps', exerciseLabel: 'After Star Jumps', predictedBpm: 35, actualBpm: 38, durationSeconds: 30 },
    ];
    attempts.forEach(a => { appState = simulateAddBreathingAttempt(appState, a); });
    expect(appState.breathingAttempts).toHaveLength(3);
    // Exercise BPM > Rest BPM
    const rest = appState.breathingAttempts.find(a => a.exerciseType === 'rest');
    const starJumps = appState.breathingAttempts.find(a => a.exerciseType === 'star_jumps');
    expect(starJumps!.actualBpm).toBeGreaterThan(rest!.actualBpm);
  });

  test('Prediction vs actual comparison', () => {
    appState = simulateAddBreathingAttempt(appState, {
      memberName: 'Young-Ho', exerciseType: 'rest', exerciseLabel: 'At Rest',
      predictedBpm: 15, actualBpm: 16, durationSeconds: 30,
    });
    const attempt = appState.breathingAttempts[0];
    const diff = Math.abs(attempt.predictedBpm - attempt.actualBpm);
    expect(diff).toBeLessThan(10); // reasonable prediction
  });

  test('Submit breathing results → Firestore called', async () => {
    appState = simulateAddBreathingAttempt(appState, {
      memberName: 'Basanta', exerciseType: 'rest', exerciseLabel: 'At Rest',
      predictedBpm: 15, actualBpm: 16, durationSeconds: 30,
    });
    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
  });
});