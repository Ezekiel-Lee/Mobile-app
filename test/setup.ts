// tests/setup.ts
// Global test setup

// Mock React Native
jest.mock('react-native', () => ({
  Alert: {
    alert: jest.fn(),
  },
  Platform: {
    OS: 'android',
  },
}));

// Silence console.warn in tests
global.console.warn = jest.fn();
global.console.error = jest.fn();

// Mock __DEV__
(global as any).__DEV__ = true;
