import { CryptoDigestAlgorithm, digest, getRandomValues, randomUUID } from 'expo-crypto';
import { Platform } from 'react-native';

// Supabase uses these Web Crypto methods for PKCE. Supply the native equivalents
// on Hermes so email sign-in uses an S256 challenge even without a browser.
if (Platform.OS !== 'web') {
  if (!globalThis.crypto) {
    Object.defineProperty(globalThis, 'crypto', {
      configurable: true,
      value: { getRandomValues, randomUUID },
    });
  }
  if (!globalThis.crypto.subtle) {
    Object.defineProperty(globalThis.crypto, 'subtle', {
      configurable: true,
      value: {
        async digest(algorithm: AlgorithmIdentifier, data: BufferSource) {
          const name = typeof algorithm === 'string' ? algorithm : algorithm.name;
          if (name !== CryptoDigestAlgorithm.SHA256) throw new Error('Unsupported digest algorithm');
          return digest(CryptoDigestAlgorithm.SHA256, data);
        },
      },
    });
  }
}
