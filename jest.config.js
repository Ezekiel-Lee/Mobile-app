// jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: [
    '**/tests/unit/**/*.test.ts',
    '**/tests/integration/**/*.test.ts',
    '**/tests/e2e/**/*.test.ts',
  ],
  moduleNameMapper: {
    // Mock native modules that can't run in Node
    'expo-sqlite': '<rootDir>/tests/__mocks__/expo-sqlite.js',
    'expo-sensors': '<rootDir>/tests/__mocks__/expo-sensors.js',
    'expo-battery': '<rootDir>/tests/__mocks__/expo-battery.js',
    'expo-notifications': '<rootDir>/tests/__mocks__/expo-notifications.js',
    'react-native-google-mobile-ads': '<rootDir>/tests/__mocks__/admob.js',
    'react-native-maps': '<rootDir>/tests/__mocks__/maps.js',
  },
  setupFiles: ['<rootDir>/tests/setup.ts'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        jsx: 'react-native',
      },
    }],
  },
  collectCoverageFrom: [
    'src/**/*.{ts,tsx}',
    '!src/**/*.d.ts',
  ],
};
