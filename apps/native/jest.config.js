module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@shared/(.*)$': '<rootDir>/../../packages/shared/$1',
    // Shared code lives outside this folder; give it this app's copy of Supabase, as Metro does.
    '^@supabase/(.*)$': '<rootDir>/node_modules/@supabase/$1',
  },
  setupFiles: ['<rootDir>/jest.setup.js'],
};
