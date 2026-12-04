import js from '@eslint/js';
import globals from 'globals';
import { defineConfig, globalIgnores } from 'eslint/config';

export default defineConfig([
  globalIgnores(['coverage']),
  {
    // The API and its scripts are CommonJS running on Node.
    files: ['**/*.js'],
    extends: [js.configs.recommended],
    languageOptions: { sourceType: 'commonjs', globals: globals.node },
  },
  {
    // Tests and the Vitest config are ES modules (Vitest loads them).
    files: ['tests/**/*.js', '**/*.test.js', '**/*.mjs'],
    languageOptions: { sourceType: 'module', globals: globals.node },
  },
]);
