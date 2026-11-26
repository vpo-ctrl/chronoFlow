import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  logLevel: 'error',
  // Served at https://api.am-hostels.com/timelog, not the site root -
  // without this, built asset URLs resolve to the domain root instead.
  base: '/timelog/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
});
