import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  computePointerGlowOffset,
  isVibrantGlowColor,
  resolveAmbientGlowColor,
} from './ambientGlow';

test('resolveAmbientGlowColor returns vibrant brand hues and falls back to theme accent for monochrome sites', () => {
  assert.equal(
    resolveAmbientGlowColor({ url: 'https://www.youtube.com', brandColor: '#FF0000' }),
    '#FF2438'
  );
  assert.equal(
    resolveAmbientGlowColor({ url: 'https://web.telegram.org', brandColor: '#24A1DE' }),
    '#29A8EB'
  );
  assert.equal(
    resolveAmbientGlowColor({ url: 'https://www.reddit.com', brandColor: '#FF4500' }),
    '#FF4D1A'
  );
  // Monochrome / near-black brands must fall back to theme accent instead of dark smudge
  assert.equal(
    resolveAmbientGlowColor({ url: 'https://github.com', brandColor: '#24292F' }),
    'var(--accent)'
  );
  assert.equal(
    resolveAmbientGlowColor({ url: 'https://www.notion.so', brandColor: '#191919' }),
    'var(--accent)'
  );
  assert.equal(
    resolveAmbientGlowColor({ url: 'https://vercel.com', brandColor: '#000000' }),
    'var(--accent)'
  );
  // Custom vibrant brand color is preserved for unknown domains
  assert.equal(
    resolveAmbientGlowColor({ url: 'https://custom-site.example', brandColor: '#e11d48' }),
    '#e11d48'
  );
  // Extracted vibrant pixel color takes top priority
  assert.equal(
    resolveAmbientGlowColor({
      url: 'https://github.com',
      brandColor: '#24292F',
      extractedColor: '#38bdf8',
    }),
    '#38bdf8'
  );
});

test('isVibrantGlowColor filters out near-black, white, and neutral grays', () => {
  assert.equal(isVibrantGlowColor('#000000'), false);
  assert.equal(isVibrantGlowColor('#191919'), false);
  assert.equal(isVibrantGlowColor('#24292F'), false);
  assert.equal(isVibrantGlowColor('#f8fafc'), false);
  assert.equal(isVibrantGlowColor('#808080'), false);
  assert.equal(isVibrantGlowColor('#4285F4'), true);
  assert.equal(isVibrantGlowColor('#FF4500'), true);
  assert.equal(isVibrantGlowColor('#10A37F'), true);
});

test('computePointerGlowOffset maps pointer position smoothly within clamped 28%-72% range', () => {
  const rect = { left: 100, top: 200, width: 100, height: 100 };
  assert.deepEqual(computePointerGlowOffset(150, 250, rect), { xPct: 50, yPct: 50 });
  assert.deepEqual(computePointerGlowOffset(100, 200, rect), { xPct: 28, yPct: 28 });
  assert.deepEqual(computePointerGlowOffset(200, 300, rect), { xPct: 72, yPct: 72 });
  // Clamps out-of-bounds coordinates safely
  assert.deepEqual(computePointerGlowOffset(0, 0, rect), { xPct: 28, yPct: 28 });
  assert.deepEqual(computePointerGlowOffset(500, 600, rect), { xPct: 72, yPct: 72 });
});

test('frameless borderless icons & theme-calibrated Dynamic Hover Ambient Glow contracts hold', () => {
  const faviconSrc = fs.readFileSync('src/components/speeddial/SiteFavicon.tsx', 'utf8');
  assert.ok(
    !faviconSrc.includes('isTransparentLogo'),
    'Loaded transparent logos must remain frameless in default borderless mode'
  );
  assert.ok(
    faviconSrc.includes("useSpatialGlassBacking\n          ? 'uniform-icon-squircle'"),
    'uniform-icon-squircle must only apply when useSpatialGlassBacking is true'
  );

  const macosCss = fs.readFileSync('src/styles/macos.css', 'utf8');
  assert.ok(macosCss.includes('.tile-ambient-glow'));
  assert.ok(macosCss.includes('--ambient-glow-opacity:'));
  assert.ok(macosCss.includes("html[data-theme='amoled-obsidian']"));
  assert.ok(macosCss.includes("html[data-theme='graphite-mono']"));
  assert.ok(macosCss.includes('--glow-x, 50%'));
  assert.ok(macosCss.includes('--tile-glow-color, var(--accent)'));
});
