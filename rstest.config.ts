// rstest.config.ts: unit and component tests in happy-dom, across packages and apps.
import { pluginReact } from '@rsbuild/plugin-react';
import { defineConfig } from '@rstest/core';

export default defineConfig({
  name: 'unit',
  globals: true,
  passWithNoTests: false,
  testEnvironment: 'happy-dom',
  include: [
    'packages/*/src/**/*.test.ts',
    'packages/*/src/**/*.test.tsx',
    'apps/*/src/**/*.test.ts',
    'apps/*/src/**/*.test.tsx',
  ],
  plugins: [pluginReact()],
});
