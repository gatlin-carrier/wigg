module.exports = {
  preset: 'jest-expo',
  roots: ['<rootDir>/src'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@shared/(.*)$': '<rootDir>/../../packages/shared/$1',
    // Shared code lives outside this folder; give it this app's copy of Supabase, as Metro does.
    '^@supabase/(.*)$': '<rootDir>/node_modules/@supabase/$1',
  },
  // Shared code sits outside this folder, so packages it needs (like Babel's helpers)
  // are also looked up in this app's node_modules, as in CI.
  modulePaths: ['<rootDir>/node_modules'],
  setupFiles: ['<rootDir>/jest.setup.js'],
};
