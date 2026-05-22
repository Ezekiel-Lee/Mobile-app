// jest.config.js
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: [
    '**/test/unit/**/*.test.ts',
    '**/test/integration/**/*.test.ts',
    '**/test/e2e/**/*.test.ts',
  ],
  moduleNameMapper: {
    // Mock native modules that can't run in Node
    'expo-sqlite': '<rootDir>/test/__mocks__/expo-sqlite.js',
    'expo-sensors': '<rootDir>/test/__mocks__/expo-sensors.js',
    'expo-battery': '<rootDir>/test/__mocks__/expo-battery.js',
    'expo-notifications': '<rootDir>/test/__mocks__/expo-notifications.js',
    'react-native-google-mobile-ads': '<rootDir>/test/__mocks__/admob.js',
    'react-native-maps': '<rootDir>/test/__mocks__/maps.js',
  },
  setupFilesAfterEnv: ['<rootDir>/test/setup.ts'],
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
