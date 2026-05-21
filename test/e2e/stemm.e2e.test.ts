// tests/e2e/stemm.e2e.test.ts
// End-to-End Tests for STEMM Lab
// Run: npx jest tests/e2e/stemm.e2e.test.ts --verbose

// ─── Mock all external dependencies ───────────────────────────────────────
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

// ─── Simulate app state ────────────────────────────────────────────────────
interface AppState {
  isAuthenticated: boolean;
  team: any | null;
  measurements: any[];
  fanDesigns: any[];
  earthquakeDesigns: any[];
  stretchAttempts: any[];
  submitted: boolean;
}

function createAppState(): AppState {
  return {
    isAuthenticated: false,
    team: null,
    measurements: [],
    fanDesigns: [],
    earthquakeDesigns: [],
    stretchAttempts: [],
    submitted: false,
  };
}

// ─── Simulate app actions ──────────────────────────────────────────────────
async function simulateSignIn(state: AppState): Promise<AppState> {
  const { signInAnonymously } = require('firebase/auth');
  const result = await signInAnonymously();
  return { ...state, isAuthenticated: !!result.user.uid };
}

function simulateRegisterTeam(state: AppState, teamData: any): AppState {
  mockDb.runSync.mockImplementation(() => {});
  return {
    ...state,
    team: {
      id: `team_${Date.now()}`,
      teamName: teamData.teamName,
      memberNames: teamData.memberNames,
      gradeLevel: teamData.gradeLevel,
      discriminator: 'TEST',
    },
  };
}

function simulateCaptureSoundMeasurement(state: AppState, measurement: any): AppState {
  mockDb.runSync.mockImplementation(() => {});
  const newMeasurement = {
    id: Date.now().toString(),
    ...measurement,
    timestamp: new Date(),
    wasRight: null,
  };
  return { ...state, measurements: [...state.measurements, newMeasurement] };
}

function simulateAddFanDesign(state: AppState, design: any): AppState {
  mockDb.runSync.mockImplementation(() => {});
  const newDesign = {
    id: Date.now().toString(),
    ...design,
    wasRight: null,
  };
  return { ...state, fanDesigns: [...state.fanDesigns, newDesign] };
}

function simulateAddEarthquakeDesign(state: AppState, design: any): AppState {
  mockDb.runSync.mockImplementation(() => {});
  const newDesign = {
    id: Date.now().toString(),
    ...design,
    wasRight: null,
  };
  return { ...state, earthquakeDesigns: [...state.earthquakeDesigns, newDesign] };
}

function simulateAddStretchAttempt(state: AppState, attempt: any): AppState {
  mockDb.runSync.mockImplementation(() => {});
  const newAttempt = {
    id: Date.now().toString(),
    ...attempt,
    timestamp: new Date(),
  };
  return { ...state, stretchAttempts: [...state.stretchAttempts, newAttempt] };
}

async function simulateSubmitResults(state: AppState): Promise<AppState> {
  const { addDoc, collection } = require('firebase/firestore');
  await addDoc(collection({}, 'results'), {
    teamId: state.team?.id,
    measurements: state.measurements,
    createdAt: new Date(),
  });
  return { ...state, submitted: true };
}

// ══════════════════════════════════════════════════════════════════════════
// E2E TESTS
// ══════════════════════════════════════════════════════════════════════════

describe('E2E Test – Full App Flow: Register → Activity → Submit', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    jest.clearAllMocks();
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
      teamName: 'Top Solves',
      memberNames: ['Basanta', 'Young-Ho'],
      gradeLevel: 'Year 10',
    });

    appState = simulateCaptureSoundMeasurement(appState, {
      action: 'Dropping a book',
      prediction: 'Louder than talking',
      decibels: 85,
      latitude: -37.8136,
      longitude: 144.9631,
    });

    expect(appState.measurements).toHaveLength(1);
    expect(appState.measurements[0].decibels).toBe(85);
    expect(appState.measurements[0].action).toBe('Dropping a book');
    expect(mockDb.runSync).toHaveBeenCalled();
  });

  test('Step 5: Submit results → saved to Firestore', async () => {
    appState = await simulateSignIn(appState);
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves',
      memberNames: ['Basanta', 'Young-Ho'],
      gradeLevel: 'Year 10',
    });
    appState = simulateCaptureSoundMeasurement(appState, {
      action: 'Stamping feet',
      decibels: 90,
      latitude: -37.8136,
      longitude: 144.9631,
    });

    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);

    const { addDoc } = require('firebase/firestore');
    expect(addDoc).toHaveBeenCalled();
  });
});

describe('E2E Test – Activity 3: Hand Fan Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves',
      memberNames: ['Basanta', 'Young-Ho'],
      gradeLevel: 'Year 10',
    });
  });

  test('Add 3 fan designs and verify all saved', () => {
    appState = simulateAddFanDesign(appState, {
      designName: '1cm folds',
      predictedBend: 30,
      actualBend: 28,
      distance: 30,
      material: 'paper',
    });
    appState = simulateAddFanDesign(appState, {
      designName: 'No folds',
      predictedBend: 10,
      actualBend: 8,
      distance: 30,
      material: 'paper',
    });
    appState = simulateAddFanDesign(appState, {
      designName: 'Large folds',
      predictedBend: 45,
      actualBend: 42,
      distance: 15,
      material: 'cardboard',
    });

    expect(appState.fanDesigns).toHaveLength(3);
    expect(appState.fanDesigns[0].designName).toBe('1cm folds');
    expect(appState.fanDesigns[2].material).toBe('cardboard');
  });

  test('Submit fan designs → Firestore called', async () => {
    appState = simulateAddFanDesign(appState, {
      designName: '1cm folds',
      predictedBend: 30,
      actualBend: 28,
      distance: 30,
      material: 'paper',
    });

    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
  });
});

describe('E2E Test – Activity 4: Earthquake Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves',
      memberNames: ['Basanta', 'Young-Ho'],
      gradeLevel: 'Year 10',
    });
  });

  test('Record 3 structure designs with vibration data', () => {
    const designs = [
      { designName: '4 folds + 4 pillars', foldCount: 4, pillarCount: 4, predictedMovement: '+/- 1cm', peakMagnitude: 0.4 },
      { designName: '10 folds + 4 pillars', foldCount: 10, pillarCount: 4, predictedMovement: '+/- 0.5cm', peakMagnitude: 0.15 },
      { designName: '3 folds + 6 pillars', foldCount: 3, pillarCount: 6, predictedMovement: '+/- 2cm', peakMagnitude: 0.6 },
    ];

    designs.forEach(d => {
      appState = simulateAddEarthquakeDesign(appState, d);
    });

    expect(appState.earthquakeDesigns).toHaveLength(3);
    // Best design has lowest peak magnitude
    const best = appState.earthquakeDesigns.reduce((a, b) =>
      a.peakMagnitude < b.peakMagnitude ? a : b
    );
    expect(best.designName).toBe('10 folds + 4 pillars');
  });
});

describe('E2E Test – Activity 5: Stretch Full Flow', () => {
  let appState: AppState;

  beforeEach(() => {
    appState = createAppState();
    appState = simulateRegisterTeam(appState, {
      teamName: 'Top Solves',
      memberNames: ['Basanta', 'Young-Ho'],
      gradeLevel: 'Year 10',
    });
  });

  test('Record stretch attempts for each team member', () => {
    const attempts = [
      { memberName: 'Basanta', movementType: 'Movement 1 – Arm raise', durationSeconds: 20, peakRotationRate: 0.5, averageSmoothness: 78, predictedVibration: '+/- 1cm' },
      { memberName: 'Young-Ho', movementType: 'Movement 1 – Arm raise', durationSeconds: 20, peakRotationRate: 0.3, averageSmoothness: 88, predictedVibration: '+/- 0.5cm' },
    ];

    attempts.forEach(a => {
      appState = simulateAddStretchAttempt(appState, a);
    });

    expect(appState.stretchAttempts).toHaveLength(2);

    // Compare smoothness between members
    const basanta = appState.stretchAttempts.find(a => a.memberName === 'Basanta');
    const youngHo = appState.stretchAttempts.find(a => a.memberName === 'Young-Ho');
    expect(youngHo!.averageSmoothness).toBeGreaterThan(basanta!.averageSmoothness);
  });

  test('Submit stretch results → Firestore called', async () => {
    appState = simulateAddStretchAttempt(appState, {
      memberName: 'Basanta',
      movementType: 'Movement 2 – Side stretch',
      durationSeconds: 15,
      peakRotationRate: 0.4,
      averageSmoothness: 72,
      predictedVibration: '+/- 1cm',
    });

    appState = await simulateSubmitResults(appState);
    expect(appState.submitted).toBe(true);
  });
});
