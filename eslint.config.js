import {
  base,
  browser,
  perfectionist,
  prettier,
  solid,
  typescript,
} from 'eslint-config-imperium';

const config = [
  { ignores: ['dist'] },
  ...base,
  browser,
  solid,
  typescript,
  prettier,
  perfectionist,
  {
    rules: {
      // Older browsers lack these methods and nothing polyfills them, so the
      // page would crash.
      'unicorn/prefer-iterator-to-array': 'off',
    },
  },
];

export default config;
