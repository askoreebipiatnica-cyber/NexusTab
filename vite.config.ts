import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const manifestSrc = path.resolve(__dirname, 'manifest.json');
          const manifestDest = path.resolve(distDir, 'manifest.json');
          if (fs.existsSync(distDir) && fs.existsSync(manifestSrc)) {
            fs.copyFileSync(manifestSrc, manifestDest);
          }
          // Ensure MV3 icons exist in dist/icons/ so chrome://extensions unpacked load never errors
          const distIcons = path.resolve(distDir, 'icons');
          if (fs.existsSync(distDir)) {
            fs.mkdirSync(distIcons, {recursive: true});
            const pngBase64 =
              'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGXRFWHRTb2Z0d2FyZQBBZG9iZSBJbWFnZVJlYWR5ccllPAAAACdJREFUeNpiZGBg+M9ABGBiYGBgZIQxGImqGhg1cNTAUQMHjQECDAA7dQMRbW92fAAAAABJRU5ErkJggg==';
            const buf = Buffer.from(pngBase64, 'base64');
            for (const name of ['icon-16.png', 'icon-48.png', 'icon-128.png']) {
              const target = path.resolve(distIcons, name);
              if (!fs.existsSync(target)) {
                fs.writeFileSync(target, buf);
              }
            }
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
