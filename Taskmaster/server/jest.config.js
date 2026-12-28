module.exports = {
  testEnvironment: 'node',
  testTimeout: 30000,
  maxWorkers: 1,
  forceExit: true,
  setupFilesAfterEnv: ['./tests/setup.js'],
  // Stress tests are slow — run them with `npm run test:stress`.
  testPathIgnorePatterns: ['/node_modules/', '/tests/stress/'],
  clearMocks: true,
  collectCoverageFrom: [
    '**/*.js',
    '!tests/**',
    '!scripts/**',
    '!node_modules/**',
  ],
  coverageDirectory: 'coverage',
  coverageReporters: ['text', 'lcov'],
  coverageThreshold: {
    global: {
      lines: 15,
      branches: 10,
      functions: 10,
      statements: 15,
    },
  },
};
