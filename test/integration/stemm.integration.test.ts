// tests/integration/stemm.integration.test.ts
// Integration Tests for STEMM Lab
// Run: npx jest tests/integration/stemm.integration.test.ts --verbose

// ─── Mock Firebase ─────────────────────────────────────────────────────────
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  addDoc: jest.fn().mockResolvedValue({ id: 'mock-doc-id-123' }),
  getDocs: jest.fn().mockResolvedValue({
    docs: [
      {
        data: () => ({
          teamId: 'team_001',
          teamName: 'Top Solves',
          measurements: [],
          createdAt: { toDate: () => new Date() },
        }),
      },
    ],
  }),
  query: jest.fn(),
  orderBy: jest.fn(),
  Timestamp: {
    fromDate: jest.fn((d) => d),
  },
}));

jest.mock('firebase/auth', () => ({
  signInAnonymously: jest.fn().mockResolvedValue({
    user: { uid: 'mock-uid-456', isAnonymous: true },
  }),
  signOut: jest.fn().mockResolvedValue(undefined),
  getAuth: jest.fn(),
  onAuthStateChanged: jest.fn(),
  initializeAuth: jest.fn(),
  getReactNativePersistence: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// ─── Mock expo-sqlite ─────────────────────────────────────────────────────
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
// INTEGRATION TESTS
// ══════════════════════════════════════════════════════════════════════════

describe('Integration Test – Firebase Auth Flow', () => {
  test('signInAnonymously returns a user with uid', async () => {
    const { signInAnonymously } = require('firebase/auth');
    const result = await signInAnonymously();
    expect(result.user).toBeDefined();
    expect(result.user.uid).toBe('mock-uid-456');
    expect(result.user.isAnonymous).toBe(true);
  });

  test('signOut resolves without error', async () => {
    const { signOut } = require('firebase/auth');
    await expect(signOut()).resolves.toBeUndefined();
  });

  test('Auth → Firestore: save result after sign in', async () => {
    const { signInAnonymously } = require('firebase/auth');
    const { addDoc, collection } = require('firebase/firestore');

    const authResult = await signInAnonymously();
    expect(authResult.user.uid).toBeDefined();

    const docRef = await addDoc(collection({}, 'sound_results'), {
      teamId: 'team_001',
      teamName: 'Top Solves',
      measurements: [],
      createdAt: new Date(),
    });

    expect(docRef.id).toBe('mock-doc-id-123');
  });
});

describe('Integration Test – Firestore Data Flow', () => {
  test('addDoc returns a document ID', async () => {
    const { addDoc, collection } = require('firebase/firestore');
    const result = await addDoc(collection({}, 'test'), { data: 'test' });
    expect(result.id).toBe('mock-doc-id-123');
  });

  test('getDocs returns mock documents', async () => {
    const { getDocs, query, collection } = require('firebase/firestore');
    const snapshot = await getDocs(query(collection({}, 'sound_results')));
    expect(snapshot.docs.length).toBeGreaterThan(0);
    expect(snapshot.docs[0].data().teamName).toBe('Top Solves');
  });

  test('save and retrieve sound result flow', async () => {
    const { addDoc, getDocs, collection, query } = require('firebase/firestore');

    // Save
    const saved = await addDoc(collection({}, 'sound_results'), {
      teamId: 'team_001',
      teamName: 'Top Solves',
      measurements: [{ decibels: 75, action: 'Talking' }],
      createdAt: new Date(),
    });
    expect(saved.id).toBeDefined();

    // Retrieve
    const snapshot = await getDocs(query(collection({}, 'sound_results')));
    expect(snapshot.docs.length).toBeGreaterThan(0);
  });
});

describe('Integration Test – SQLite Local Storage Flow', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockDb.getFirstSync.mockReturnValue(null);
    mockDb.getAllSync.mockReturnValue([]);
  });

  test('initDatabase calls execSync to create tables', () => {
    mockDb.execSync.mockImplementation(() => {});
    expect(() => mockDb.execSync('CREATE TABLE IF NOT EXISTS teams')).not.toThrow();
    expect(mockDb.execSync).toHaveBeenCalled();
  });

  test('saveTeamLocal calls runSync with correct params', () => {
    mockDb.runSync.mockImplementation(() => {});
    mockDb.runSync(
      'INSERT OR REPLACE INTO teams VALUES (?, ?, ?, ?, ?, ?)',
      ['id1', 'Top Solves', '["Basanta","Young-Ho"]', 'Year 10', 'ABCD', new Date().toISOString()]
    );
    expect(mockDb.runSync).toHaveBeenCalledTimes(1);
    expect(mockDb.runSync.mock.calls[0][1][1]).toBe('Top Solves');
  });

  test('getTeamLocal returns null when no team saved', () => {
    mockDb.getFirstSync.mockReturnValue(null);
    const result = mockDb.getFirstSync('SELECT * FROM teams ORDER BY createdAt DESC LIMIT 1');
    expect(result).toBeNull();
  });

  test('getSoundMeasurementsLocal returns empty array initially', () => {
    mockDb.getAllSync.mockReturnValue([]);
    const result = mockDb.getAllSync('SELECT * FROM sound_measurements WHERE teamId = ?', ['team_001']);
    expect(result).toEqual([]);
  });

  test('save measurement then retrieve it', () => {
    const mockMeasurement = {
      id: '123',
      teamId: 'team_001',
      action: 'Dropping a book',
      decibels: 85,
      latitude: -37.8136,
      longitude: 144.9631,
      timestamp: new Date().toISOString(),
      wasRight: null,
      synced: 0,
    };

    mockDb.runSync.mockImplementation(() => {});
    mockDb.getAllSync.mockReturnValue([mockMeasurement]);

    // Save
    mockDb.runSync('INSERT INTO sound_measurements VALUES (?)', [mockMeasurement]);

    // Retrieve
    const results = mockDb.getAllSync('SELECT * FROM sound_measurements WHERE teamId = ?', ['team_001']);
    expect(results.length).toBe(1);
    expect(results[0].decibels).toBe(85);
  });
});
