/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [tailwindcss(), react()],
  server: { port: 5175, strictPort: true },
  test: { setupFiles: ['./src/test/setup.ts'] },
});
