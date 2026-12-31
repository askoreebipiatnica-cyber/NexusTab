import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

test('macos.css defines .tabular-figures with lining tabular OpenType settings', () => {
  const css = fs.readFileSync(
    path.resolve(process.cwd(), 'src/styles/macos.css'),
    'utf8'
  );

  assert.match(
    css,
    /\.tabular-figures\s*\{[^}]*font-variant-numeric:\s*tabular-nums\s+lining-nums;[^}]*font-feature-settings:\s*"tnum"\s+1,\s*"lnum"\s+1;/,
    '.tabular-figures must enable tabular-nums lining-nums and OpenType tnum/lnum features'
  );
});

test('SearchBar clock & date apply tabular-nums tabular-figures on time and date elements', () => {
  const src = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/speeddial/SearchBar.tsx'),
    'utf8'
  );

  assert.match(
    src,
    /data-testid="search-clock-bar"[\s\S]*?tabular-nums tabular-figures/,
    'Clock bar container must include tabular-nums tabular-figures'
  );
  assert.match(
    src,
    /data-testid="search-clock-time"[\s\S]*?tabular-nums tabular-figures/,
    'Clock time element must include tabular-nums tabular-figures'
  );
  assert.match(
    src,
    /data-testid="search-clock-date"[\s\S]*?tabular-nums tabular-figures/,
    'Clock date element must include tabular-nums tabular-figures'
  );
});

test('WeatherWidget and WeatherLocationSettings apply tabular-nums tabular-figures across all numeric readouts', () => {
  const widgetSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/widgets/WeatherWidget.tsx'),
    'utf8'
  );
  const settingsSrc = fs.readFileSync(
    path.resolve(
      process.cwd(),
      'src/components/settings/WeatherLocationSettings.tsx'
    ),
    'utf8'
  );

  for (const testId of [
    'weather-mini-temp',
    'weather-date-condition',
    'weather-full-temp',
    'weather-feels-like',
    'weather-wind-value',
    'weather-precip-value',
    'weather-provider-status',
  ]) {
    assert.match(
      widgetSrc,
      new RegExp(`data-testid="${testId}"[\\s\\S]{0,180}tabular-nums tabular-figures`),
      `WeatherWidget ${testId} must apply tabular-nums tabular-figures`
    );
  }

  assert.ok(
    !widgetSrc.includes('[font-variant-numeric:tabular-nums]'),
    'WeatherWidget should use standardized tabular-nums tabular-figures instead of arbitrary bracket classes'
  );
  assert.ok(
    !settingsSrc.includes('[font-variant-numeric:tabular-nums]'),
    'WeatherLocationSettings should use standardized tabular-nums tabular-figures instead of arbitrary bracket classes'
  );
  assert.match(
    settingsSrc,
    /tabular-nums tabular-figures/,
    'WeatherLocationSettings coordinates must apply tabular-nums tabular-figures'
  );
});
