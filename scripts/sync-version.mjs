import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Synchronizes the version field from package.json into manifest.json
 * (and public/manifest.json if present) without external dependencies.
 */
export function syncManifestVersion(rootDir = process.cwd()) {
  const pkgPath = path.resolve(rootDir, 'package.json');
  const pkgRaw = fs.readFileSync(pkgPath, 'utf8');
  const pkg = JSON.parse(pkgRaw);
  const version = typeof pkg.version === 'string' ? pkg.version.trim() : '';

  if (!/^\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version)) {
    throw new Error(`Invalid package.json version "${pkg.version}"`);
  }

  const targets = [
    path.resolve(rootDir, 'manifest.json'),
    path.resolve(rootDir, 'public', 'manifest.json'),
    path.resolve(rootDir, 'extension', 'manifest.json'),
  ];

  const updatedFiles = [];
  for (const manifestPath of targets) {
    if (!fs.existsSync(manifestPath)) continue;
    const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
    const manifest = JSON.parse(manifestRaw);
    if (manifest.version !== version) {
      manifest.version = version;
      fs.writeFileSync(
        manifestPath,
        `${JSON.stringify(manifest, null, 2)}\n`,
        'utf8'
      );
      updatedFiles.push(path.relative(rootDir, manifestPath));
    }
  }

  return { version, updatedFiles };
}

const isDirectExecution =
  typeof process.argv[1] === 'string' &&
  fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);

if (isDirectExecution) {
  const result = syncManifestVersion(process.cwd());
  console.log(
    `[sync-version] v${result.version}` +
      (result.updatedFiles.length > 0
        ? ` -> updated ${result.updatedFiles.join(', ')}`
        : ' (manifests already up to date)')
  );
}
