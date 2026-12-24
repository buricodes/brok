import globals from 'globals';
import { globalsOfPage } from './tools/lint/window-globals.mjs';

const rules = {
  'no-undef': 'error',
  'no-unused-vars': ['warn', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
  'no-dupe-keys': 'error',
  'no-dupe-else-if': 'error',
  'no-duplicate-case': 'error',
  'no-unreachable': 'error',
  'no-self-assign': 'error',
  'no-const-assign': 'error',
  'no-unsafe-negation': 'error',
  'use-isnan': 'error',
  'valid-typeof': 'error',
};
const ignores = [
  '**/node_modules/',
  'backend/compat/',
  'backend/mermaid.js',
  'build*/',
  'design/',
  'dist.noindex/',
  'docs/',
  'shell/',
  'vendor/',
];
const windowRules = {
  ...rules,
  'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
};
const loadedLater = { DeckDraw: 'readonly', mermaid: 'readonly' };
const inWindow = { ...globals.browser, ...loadedLater, ...globalsOfPage('backend/app.html') };
const inNotch = { ...globals.browser, ...globalsOfPage('mascot/index.html') };

export default [
  { ignores },
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module', globals: globals.node }, rules },
  {
    files: [
      'backend/typelogin.mjs',
      'backend/x/page.mjs',
      'backend/film/inpage.mjs',
      'test/helpers/fake-x.mjs',
    ],
    languageOptions: { globals: { ...globals.browser, brokLook: 'readonly', brokAt: 'readonly' } },
  },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: globals.node }, rules },
  {
    files: ['backend/*.js', 'backend/window/*.js'],
    languageOptions: { sourceType: 'script', globals: inWindow },
    rules: windowRules,
  },
  {
    files: ['mascot/*.js', 'mascot/notch/*.js'],
    languageOptions: { sourceType: 'script', globals: inNotch },
    rules: windowRules,
  },
];
