import * as esbuild from 'esbuild';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {defineConfig} from 'vite';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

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
        closeBundle: async (error?: Error): Promise<void> => {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          const distAiStudioAssets = path.resolve(distDir, 'assets/aistudio');
          if (fs.existsSync(distAiStudioAssets)) {
            fs.rmSync(distAiStudioAssets, {recursive: true, force: true});
          }
          const srcAssets = path.resolve(ROOT_DIR, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          const manifestSrc = path.resolve(ROOT_DIR, 'manifest.json');
          const manifestDest = path.resolve(distDir, 'manifest.json');
          if (fs.existsSync(distDir) && fs.existsSync(manifestSrc)) {
            const stripExtPrefix = (p: unknown) =>
              typeof p === 'string' ? p.replace(/^extension\//, '') : p;
            const parsedManifest = JSON.parse(
              fs.readFileSync(manifestSrc, 'utf8')
            ) as {
              chrome_url_overrides?: { newtab?: string };
              action?: { default_popup?: string };
              background?: { service_worker?: string };
              icons?: Record<string, string>;
            };
            if (parsedManifest.chrome_url_overrides?.newtab) {
              parsedManifest.chrome_url_overrides.newtab = stripExtPrefix(
                parsedManifest.chrome_url_overrides.newtab
              ) as string;
            }
            if (parsedManifest.action?.default_popup) {
              parsedManifest.action.default_popup = stripExtPrefix(
                parsedManifest.action.default_popup
              ) as string;
            }
            if (parsedManifest.background?.service_worker) {
              parsedManifest.background.service_worker = stripExtPrefix(
                parsedManifest.background.service_worker
              ) as string;
            }
            if (parsedManifest.icons && typeof parsedManifest.icons === 'object') {
              for (const key of Object.keys(parsedManifest.icons)) {
                parsedManifest.icons[key] = stripExtPrefix(
                  parsedManifest.icons[key]
                ) as string;
              }
            }
            fs.writeFileSync(
              manifestDest,
              `${JSON.stringify(parsedManifest, null, 2)}\n`,
              'utf8'
            );
          }
          if (fs.existsSync(distDir)) {
            // Build MV3 Service Worker & standalone Shadow DOM overlay without shared chunks
            await esbuild.build({
              entryPoints: [path.resolve(ROOT_DIR, 'src/background/index.ts')],
              outfile: path.resolve(distDir, 'background.js'),
              bundle: true,
              format: 'esm',
              platform: 'browser',
              target: 'es2022',
              minify: true,
            });
            await esbuild.build({
              entryPoints: [path.resolve(ROOT_DIR, 'src/content/tabSwitcher.ts')],
              outfile: path.resolve(distDir, 'tab-switcher.js'),
              bundle: true,
              format: 'iife',
              platform: 'browser',
              target: 'es2022',
              minify: true,
            });
            await esbuild.build({
              entryPoints: [path.resolve(ROOT_DIR, 'src/offscreen/radioAudio.ts')],
              outfile: path.resolve(distDir, 'offscreen.js'),
              bundle: true,
              format: 'esm',
              platform: 'browser',
              target: 'es2022',
              minify: true,
            });
            const offscreenHtmlSrc = path.resolve(ROOT_DIR, 'offscreen.html');
            if (fs.existsSync(offscreenHtmlSrc)) {
              fs.copyFileSync(offscreenHtmlSrc, path.resolve(distDir, 'offscreen.html'));
            }
            // Mirror built extension into tracked `extension/` folder so GitHub
            // "Code -> Download ZIP" (`NexusTab-main`) works directly in Chrome without CLI
            const extensionDir = path.resolve(ROOT_DIR, 'extension');
            fs.rmSync(extensionDir, {recursive: true, force: true});
            fs.cpSync(distDir, extensionDir, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(ROOT_DIR, '.'),
      },
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(ROOT_DIR, 'index.html'),
          popup: path.resolve(ROOT_DIR, 'popup.html'),
        },
        output: {
          manualChunks(id) {
            const norm = id.replace(/\\/g, '/');
            if (
              norm.includes('/node_modules/react/') ||
              norm.includes('/node_modules/react-dom/') ||
              norm.includes('/node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (
              norm.includes('/node_modules/motion/') ||
              norm.includes('/node_modules/motion-dom/') ||
              norm.includes('/node_modules/motion-utils/') ||
              norm.includes('/node_modules/framer-motion/')
            ) {
              return 'vendor-motion';
            }
            if (norm.includes('/node_modules/lucide-react/')) {
              return 'vendor-icons';
            }
            if (norm.includes('/src/i18n/')) {
              return 'i18n-locales';
            }
            return undefined;
          },
        },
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
