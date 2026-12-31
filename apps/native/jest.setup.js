// AsyncStorage ships a mock for tests; the real one needs a phone.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);
