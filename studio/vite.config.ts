import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => {
  const isSingleFile =
    mode === 'singlefile' ||
    (globalThis as { process?: { env?: Record<string, string | undefined> } })
      .process?.env?.VITE_SINGLEFILE === '1';

  return {
    base: './',
    plugins: isSingleFile ? [react(), viteSingleFile()] : [react()],
    build: isSingleFile
      ? {
          outDir: 'release',
          emptyOutDir: true,
        }
      : {
          outDir: 'dist',
          emptyOutDir: true,
        },
  };
});
