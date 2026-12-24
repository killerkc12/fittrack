// Test harness: the signed-in app with fake Firebase and sample workouts. Run: npx vite -c harness/vite.config.js
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
const h = (f) => path.resolve(__dirname, f);
export default defineConfig({
  root: path.resolve(__dirname, '..'),
  plugins: [react(), {
    name: 'harness-mocks', enforce: 'pre',
    resolveId(id, importer) {
      if (!importer || importer.includes('node_modules') || importer.includes('/harness/')) return null;
      if (id === 'firebase/app') return h('firebase-app.js');
      if (id === 'firebase/auth') return h('firebase-auth.js');
      if (id === 'firebase/firestore') return h('firebase-firestore.js');
      if (id === 'virtual:pwa-register') return h('pwa.js');
      return null;
    },
  }],
});
