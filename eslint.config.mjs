import js from '@eslint/js'
import nx from '@nx/eslint-plugin'
import globals from 'globals'
import noCodeComments from './scripts/no-code-comments.mjs'

const layers = {
  'scope:app': ['scope:app', 'scope:game'],
  'scope:game': ['scope:game', 'scope:shared'],
  'scope:shared': ['scope:shared'],
  'type:app': ['type:feature'],
  'type:feature': ['type:data-access', 'type:ui', 'type:util'],
  'type:data-access': ['type:util'],
  'type:ui': ['type:util'],
  'type:util': ['type:util'],
  'type:e2e': ['type:app'],
}

export default [
  { ignores: ['**/dist/**', '**/.nx/**', '**/test-results/**', 'coverage/**'] },
  js.configs.recommended,
  {
    files: ['**/*.{js,mjs}'],
    plugins: { umpire: { rules: { 'no-code-comments': noCodeComments } } },
    linterOptions: { noInlineConfig: true },
    rules: {
      'umpire/no-code-comments': 'error',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'no-restricted-imports': ['error', { patterns: ['@sleigh/*/*'] }],
    },
  },
  {
    files: ['**/*.mjs', '**/*.test.js'],
    languageOptions: { globals: globals.node },
  },
  {
    files: [
      'apps/**/*.js',
      'apps/**/*.mjs',
      'libs/domains/game/{feature-flight,ui-kit-scene}/**/*.{js,mjs}',
    ],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['apps/**/*.{js,mjs}', 'libs/**/*.{js,mjs}'],
    plugins: { '@nx': nx },
    rules: {
      '@nx/enforce-module-boundaries': [
        'error',
        {
          depConstraints: Object.entries(layers).map(([sourceTag, onlyDependOnLibsWithTags]) => ({
            sourceTag,
            onlyDependOnLibsWithTags,
          })),
        },
      ],
    },
  },
]
