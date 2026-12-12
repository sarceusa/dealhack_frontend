// The browser end-to-end test (e2e/run.py) serves the app with this config: its own ports, and /api sent to the test
// backend. Development keeps using vite.config.js.
import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';

const web = Number(process.env.E2E_WEB_PORT || 5181);
const api = Number(process.env.E2E_API_PORT || 8011);
export default defineConfig({
  plugins: [react()],
  cacheDir: process.env.E2E_VITE_CACHE || 'node_modules/.vite-e2e',
  server: {port: web, strictPort: true, host: '127.0.0.1', proxy: {'/api': `http://127.0.0.1:${api}`}},
});
