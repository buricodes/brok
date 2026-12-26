import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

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
  '.claude/',
  '**/node_modules/',
  'desktop/dist/',
  'mascot/dist/',
  'backend/compat/',
  'backend/public/mermaid.js',
  'backend/shared',
  'backend/public/web/',
  'build*/',
  'design/',
  'dist.noindex/',
  'docs/',
  'shell/',
  'vendor/',
];
const otherFeatures = {
  group: ['@/features/*/*', '../../*/*'],
  message: 'Use what the other feature exports from its index.ts.',
};
const anyFeature = { group: ['**/features/**'], message: 'Shared code never imports from a feature.' };
const noDefaultExport = { selector: 'ExportDefaultDeclaration', message: 'Use a named export.' };
const noRawHtml = [
  {
    selector: 'JSXAttribute[name.name=/^(dangerouslySetInnerHTML|srcDoc)$/]',
    message: 'Raw HTML can run code from outside. Let React draw it as text.',
  },
  {
    selector: 'MemberExpression[property.name=/^(innerHTML|outerHTML|insertAdjacentHTML|srcdoc)$/]',
    message: 'Raw HTML can run code from outside. Let React draw it as text.',
  },
];
const typed = {
  extends: [tseslint.configs.strict],
  languageOptions: { globals: globals.browser },
  rules: {
    '@typescript-eslint/consistent-type-imports': 'error',
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'no-script-url': 'error',
    'no-restricted-syntax': ['error', noDefaultExport, ...noRawHtml],
  },
};
const DRAWN_BY_REACT = ['frontend/src/**/*.{ts,tsx}', 'mascot/src/windows/**/*.{ts,tsx}'];
export default tseslint.config(
  { ignores },
  { files: ['**/*.mjs'], languageOptions: { sourceType: 'module', globals: globals.node }, rules },
  {
    files: ['backend/**/*.ts'],
    plugins: { '@typescript-eslint': tseslint.plugin },
    languageOptions: { parser: tseslint.parser, globals: { ...globals.node, NodeJS: 'readonly' } },
    rules: {
      ...rules,
      'no-unused-vars': 'off',
      '@typescript-eslint/no-unused-vars': rules['no-unused-vars'],
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/ban-ts-comment': 'error',
      '@typescript-eslint/consistent-type-imports': ['error', { disallowTypeAnnotations: false }],
    },
  },
  {
    files: [
      'backend/src/modules/logins/inSignInPage.ts',
      'backend/src/modules/x/page.ts',
      'backend/src/modules/x/messages/page.ts',
      'backend/src/modules/film/inPage.ts',
      'backend/src/modules/meetings/join/inCall.ts',
      'test/helpers/fake-x.mjs',
    ],
    languageOptions: { globals: { ...globals.browser, brokLook: 'readonly', brokAt: 'readonly' } },
  },
  { files: [...DRAWN_BY_REACT, 'shared/**/*.ts'], ...typed },
  {
    files: ['mascot/src/**/*.ts', 'desktop/src/**/*.ts'],
    ignores: ['mascot/src/windows/**'],
    ...typed,
    languageOptions: { globals: { ...globals.node, NodeJS: 'readonly' } },
    rules: {
      ...typed.rules,
      '@typescript-eslint/no-empty-function': 'off',
      '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }],
    },
  },
  {
    files: ['mascot/src/main/pages/readPage.ts', 'mascot/src/preload/*.ts'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: [
      'frontend/src/**/*.test.{ts,tsx}',
      'mascot/src/windows/**/*.test.{ts,tsx}',
      'mascot/src/windows/notch/parts/NotchFace.tsx',
      'frontend/src/components/Face.tsx',
      'frontend/src/features/settings/voice/check/threads/Threads.tsx',
    ],
    rules: { 'no-restricted-syntax': ['error', noDefaultExport] },
  },
  { files: ['frontend/src/**/*.test.{ts,tsx}'], rules: { 'no-script-url': 'off' } },
  { files: DRAWN_BY_REACT, ...reactHooks.configs.flat.recommended },
  {
    files: ['frontend/src/features/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [otherFeatures] }] },
  },
  {
    files: ['frontend/src/{components,lib}/**', 'shared/**'],
    rules: { 'no-restricted-imports': ['error', { patterns: [anyFeature] }] },
  },
  { files: ['**/*.mts'], extends: [tseslint.configs.strict], languageOptions: { globals: globals.node } },
  { files: ['**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: globals.node }, rules },
);
