import { defineConfig } from 'vite';

// Relative base so the same build works at a domain root, at
// https://<user>.github.io/steplens/ and from the local preview server.
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    target: 'es2020',
    sourcemap: false,
  },
  server: { host: '0.0.0.0', port: 5173 },
  preview: { host: '0.0.0.0', port: 4173 },
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node',
  },
});
