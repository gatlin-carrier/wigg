// AsyncStorage ships a mock for tests; the real one needs a phone.
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// Exercise the native runtime, where Hermes lacks a built-in Web Crypto object.
// The Expo preset's default native crypto mock returns empty bytes.
Object.defineProperty(globalThis, 'crypto', { value: undefined, writable: true, configurable: true });
jest.mock('expo-crypto', () => {
  const { webcrypto } = require('node:crypto');
  return {
    getRandomValues: webcrypto.getRandomValues.bind(webcrypto),
    randomUUID: webcrypto.randomUUID.bind(webcrypto),
    digest: webcrypto.subtle.digest.bind(webcrypto.subtle),
    CryptoDigestAlgorithm: { SHA256: 'SHA-256' },
  };
});
