const expoConfig = require('eslint-config-expo/flat');

/** @type {import('eslint').Linter.Config[]} */
module.exports = [
  ...expoConfig,
  {
    ignores: ['coverage/**', 'dist/**', 'tmp/**', 'ios/**', 'android/**'],
  },
  {
    // Config files run in Node as CommonJS.
    files: ['*.config.js'],
    languageOptions: {
      globals: { __dirname: 'readonly', module: 'writable', require: 'readonly' },
    },
  },
  {
    rules: {
      // Enums are `as const` objects with a type of the same name (JobStatus.Queued and
      // JobStatus); TypeScript itself reports real redeclarations.
      '@typescript-eslint/no-redeclare': 'off',
      eqeqeq: ['error', 'always', { null: 'ignore' }],
      curly: ['error', 'all'],
      'no-console': ['error', { allow: ['error'] }],
      'no-var': 'error',
      'prefer-const': 'error',
      'object-shorthand': 'error',
      'no-param-reassign': 'error',
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    // Rules that read the types: promises nobody waits for, async handlers where a plain
    // function is expected, switches that miss a case of a union.
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: __dirname },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'inline-type-imports' },
      ],
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/await-thenable': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
    },
  },
  {
    // A layer is used through its index.ts. Deep imports allowed on purpose: the hooks of the
    // data layer and the navigation types, imported directly to avoid import cycles.
    files: ['src/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/*/*', '!@/data/hooks', '!@/navigation/types'],
              message: 'Import a layer through its index.ts, e.g. @/data or @/components.',
            },
          ],
        },
      ],
    },
  },
  {
    // jest.mock factories run before imports, so mocks load modules with require().
    files: ['__tests__/**', 'jest.setup.js'],
    languageOptions: {
      globals: { jest: 'readonly' },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
