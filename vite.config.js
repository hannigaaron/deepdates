import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `--mode preview` baut eine einzelne HTML-Datei, in der der Kauf simuliert wird.
// Der normale Build ist für die App Stores und enthält diese Simulation nicht.
export default defineConfig(({ mode }) => ({
  base: './',
  define: { __PREVIEW__: JSON.stringify(mode === 'preview') },
  plugins: mode === 'preview' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
}));
