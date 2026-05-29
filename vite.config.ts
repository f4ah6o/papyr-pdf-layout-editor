/// <reference types="vitest/config" />
import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig as defineViteConfig } from 'vite';
import { defineConfig as defineVitestConfig, mergeConfig } from 'vitest/config';

export default mergeConfig(
  defineViteConfig({
    root: resolve(__dirname, 'src/client'),
    plugins: [react()],
    build: {
      outDir: resolve(__dirname, 'dist/client'),
      emptyOutDir: true
    }
  }),
  defineVitestConfig({
    test: {
      root: __dirname,
      environment: 'node',
      include: ['src/**/*.test.ts']
    }
  })
);
