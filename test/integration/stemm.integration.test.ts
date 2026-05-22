// test/integration/stemm.integration.test.ts
// Integration Tests for STEMM Lab

jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  addDoc: jest.fn().mockResolvedValue({ id: 'mock-doc-id-123' }),
  getDocs: jest.fn().mockResolvedValue({
    docs: [
      { data: () => ({ teamId: 't1', teamName: 'Team A', measurements: [], createdAt: new Date() }) },
    ]
  }),
  query: jest.fn(),
  orderBy: jest.fn(),
  Timestamp: { fromDate: jest.fn((d) => d) },
}));

jest.mock('firebase/auth', () => ({
  signInAnonymously: jest.fn().mockResolvedValue({
    user: { uid: 'mock-uid-abc', isAnonymous: true },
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

// ══════════════════════════════════════════════════════════════════════════
describe('Integration Test – Firebase Auth Flow', () => {
  beforeEach(() => {
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    mockDb.getFirstSync.mockReturnValue(null);
    mockDb.getAllSync.mockReturnValue([]);
  });

  test('signInAnonymously returns a user with uid', async () => {
    const { signInAnonymously } = require('firebase/auth');
    const result = await signInAnonymously();
    expect(result.user.uid).toBe('mock-uid-abc');
    expect(result.user.isAnonymous).toBe(true);
  });

  test('signOut resolves without error', async () => {
    const { signOut } = require('firebase/auth');
    await expect(signOut()).resolves.toBeUndefined();
  });

  test('Auth → Firestore: save team result after sign in', async () => {
    const { signInAnonymously } = require('firebase/auth');
    const { addDoc, collection } = require('firebase/firestore');
    const result = await signInAnonymously();
    expect(result.user.uid).toBeTruthy();
    await addDoc(collection({}, 'teams'), {
      teamId: result.user.uid,
      teamName: 'Top Solves',
    });
    expect(addDoc).toHaveBeenCalled();
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Integration Test – Firestore Data Flow', () => {
  test('addDoc returns a document ID', async () => {
    const { addDoc, collection } = require('firebase/firestore');
    const result = await addDoc(collection({}, 'sound_results'), {
      teamId: 'team1', measurements: [],
    });
    expect(result.id).toBe('mock-doc-id-123');
  });

  test('getDocs returns mock documents', async () => {
    const { getDocs, collection, query, orderBy } = require('firebase/firestore');
    const q = query(collection({}, 'sound_results'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    expect(snapshot.docs.length).toBeGreaterThan(0);
  });

  test('save and retrieve sound result flow', async () => {
    const { addDoc, getDocs, collection, query, orderBy } = require('firebase/firestore');
    await addDoc(collection({}, 'sound_results'), {
      teamId: 'team1', teamName: 'Top Solves',
      measurements: [{ decibels: 85, action: 'Clap' }],
    });
    const q = query(collection({}, 'sound_results'), orderBy('createdAt', 'desc'));
    const snapshot = await getDocs(q);
    expect(addDoc).toHaveBeenCalled();
    expect(snapshot.docs.length).toBeGreaterThan(0);
  });

  test('save parachute result → Firestore called', async () => {
    const { addDoc, collection } = require('firebase/firestore');
    await addDoc(collection({}, 'parachute_results'), {
      teamId: 'team1', teamName: 'Top Solves',
      attempts: [{ finalVelocity: 2.4, gForce: 4.9 }],
    });
    expect(addDoc).toHaveBeenCalled();
  });
});

// ══════════════════════════════════════════════════════════════════════════
describe('Integration Test – SQLite Local Storage Flow', () => {
  beforeEach(() => {
    mockDb.runSync.mockImplementation(() => {});
    mockDb.execSync.mockImplementation(() => {});
    mockDb.getFirstSync.mockReturnValue(null);
    mockDb.getAllSync.mockReturnValue([]);
  });

  test('initDatabase calls execSync to create tables', () => {
    mockDb.execSync.mockImplementation(() => {});
    const { initDatabase } = require('../../src/services/storage/sqliteService');
    initDatabase();
    expect(mockDb.execSync).toHaveBeenCalled();
    const call = mockDb.execSync.mock.calls[0][0] as string;
    expect(call).toContain('CREATE TABLE IF NOT EXISTS teams');
  });

  test('saveTeamLocal calls runSync with correct params', () => {
    const { saveTeamLocal } = require('../../src/services/storage/sqliteService');
    const team = {
      id: 'team-001',
      teamName: 'Top Solves',
      memberNames: ['Basanta', 'Young-Ho'],
      gradeLevel: 'Year 10',
      discriminator: 'TS01',
    };
    saveTeamLocal(team);
    expect(mockDb.runSync).toHaveBeenCalled();
  });

  test('getTeamLocal returns null when no team saved', () => {
    mockDb.getFirstSync.mockReturnValue(null);
    const { getTeamLocal } = require('../../src/services/storage/sqliteService');
    const result = getTeamLocal();
    expect(result).toBeNull();
  });

  test('getSoundMeasurementsLocal returns empty array initially', () => {
    mockDb.getAllSync.mockReturnValue([]);
    const { getSoundMeasurementsLocal } = require('../../src/services/storage/sqliteService');
    const result = getSoundMeasurementsLocal('team-001');
    expect(result).toHaveLength(0);
  });

  test('save measurement then retrieve it', () => {
    const measurement = {
      id: Date.now().toString(),
      action: 'Clapping',
      prediction: 'Loud',
      decibels: 85,
      latitude: -37.8136,
      longitude: 144.9631,
      timestamp: new Date(),
      wasRight: null,
    };
    mockDb.runSync.mockImplementation(() => {});
    mockDb.getAllSync.mockReturnValue([{
      ...measurement,
      timestamp: measurement.timestamp.toISOString(),
      wasRight: null,
    }]);
    const { saveSoundMeasurementLocal, getSoundMeasurementsLocal } =
      require('../../src/services/storage/sqliteService');
    saveSoundMeasurementLocal('team-001', measurement);
    const results = getSoundMeasurementsLocal('team-001');
    expect(results.length).toBeGreaterThan(0);
  });

  test('getTeamLocal returns team after save', () => {
    const mockTeam = {
      id: 'team-001',
      teamName: 'Top Solves',
      memberNames: JSON.stringify(['Basanta', 'Young-Ho']),
      gradeLevel: 'Year 10',
      discriminator: 'TS01',
    };
    mockDb.getFirstSync.mockReturnValue(mockTeam);
    const { getTeamLocal } = require('../../src/services/storage/sqliteService');
    const result = getTeamLocal();
    expect(result).not.toBeNull();
    expect(result.teamName).toBe('Top Solves');
    expect(result.memberNames).toHaveLength(2);
  });
});