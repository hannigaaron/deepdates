import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// preview: eine einzelne HTML-Datei zum Zeigen im Browser.
// testapp: App für dein Handy und für Freunde.
// In beiden wird der Kauf simuliert. Nur der normale Build gehört in die App Stores.
export default defineConfig(({ mode }) => {
  const preview = mode === 'preview';
  return {
    base: './',
    define: { __PREVIEW__: JSON.stringify(preview || mode === 'testapp') },
    plugins: preview ? [viteSingleFile()] : [],
    build: { outDir: preview ? 'dist-preview' : 'dist' },
  };
});
