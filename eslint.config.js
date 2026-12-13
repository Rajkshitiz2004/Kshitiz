import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';

export default tseslint.config(
  { ignores: ['dist'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  // Three.js objects are mutated every frame by design.
  { files: ['src/components/three/**'], rules: { 'react-hooks/immutability': 'off' } },
);
