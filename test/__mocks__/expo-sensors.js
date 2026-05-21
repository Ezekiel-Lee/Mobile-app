// tests/__mocks__/expo-sensors.js
module.exports = {
  Accelerometer: {
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  },
  Gyroscope: {
    setUpdateInterval: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    requestPermissionsAsync: jest.fn().mockResolvedValue({ status: 'granted' }),
  },
};
