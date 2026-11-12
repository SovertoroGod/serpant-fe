import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    host: 'localhost',
    port: 5173,
    strictPort: true,
  },
  preview: {
    host: 'localhost',
    strictPort: true,
  },
  test: {
    environment: 'node',
    clearMocks: true,
    restoreMocks: true,
  },
});
