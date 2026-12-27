import { openBrowserDownloadSettingsPage } from '../platform/tabs';
import { safeFilename, sanitizeDownloadSubfolder } from './videoLoaderParser';

export type DownloadFolderSettingsResult = 'opened' | 'unavailable';

/**
 * Generates a collision-free filename (e.g. "clip (1).mp4") without scanning any OS directory.
 * Always sanitizes the base filename to prevent traversal or reserved Windows names.
 */
export function formatUniqueFilename(
  candidateName: string,
  existingNames: Iterable<string>
): string {
  const safe = safeFilename(candidateName, '.mp4');
  const existing = new Set<string>();
  for (const name of existingNames) {
    existing.add(name.toLowerCase());
  }
  if (!existing.has(safe.toLowerCase())) {
    return safe;
  }
  const dotIdx = safe.lastIndexOf('.');
  const stem = dotIdx > 0 ? safe.slice(0, dotIdx) : safe;
  const ext = dotIdx > 0 ? safe.slice(dotIdx) : '';
  for (let i = 1; i <= 999; i += 1) {
    const next = `${stem} (${i})${ext}`;
    if (!existing.has(next.toLowerCase())) {
      return next;
    }
  }
  return `${stem}-${Date.now()}${ext}`;
}

/**
 * Extracts and sanitizes the top-level directory name from a relative path string.
 */
export function extractPickedFolderName(relativePath: string): string {
  if (!relativePath || typeof relativePath !== 'string') return '';
  const normalized = relativePath.replace(/\\/g, '/').trim();
  const slashIdx = normalized.indexOf('/');
  if (slashIdx <= 0) return '';
  const topDir = normalized.slice(0, slashIdx).trim();
  if (!topDir || topDir === '.' || topDir === '..') return '';
  return sanitizeDownloadSubfolder(topDir);
}

/**
 * Extracts the parent OS directory path from a full download file path
 * (e.g. "D:\\Reels\\clip.mp4" -> "D:\\Reels", "/Users/alex/Videos/a.mp4" -> "/Users/alex/Videos").
 */
export function extractParentDirectory(fullPath: string): string {
  if (!fullPath || typeof fullPath !== 'string') return '';
  const trimmed = fullPath.trim();
  if (!trimmed) return '';
  const lastSlash = Math.max(trimmed.lastIndexOf('/'), trimmed.lastIndexOf('\\'));
  if (lastSlash <= 0) return '';
  // Preserve Windows drive root backslash (e.g. "D:\\file.mp4" -> "D:\\")
  if (lastSlash === 2 && /^[A-Za-z]:[\\/]/.test(trimmed)) {
    return trimmed.slice(0, 3);
  }
  return trimmed.slice(0, lastSlash);
}

/**
 * Resolves the relative subfolder passed to chrome.downloads.download:
 * - Default right after install: "NexusTab"
 * - Once the user selects their own folder in settings (downloadFolder === ''):
 *   returns '' so files save directly into the user's chosen directory without "NexusTab".
 */
export function resolveEffectiveDownloadFolder(downloadFolder: unknown): string {
  if (typeof downloadFolder !== 'string') return 'NexusTab';
  if (downloadFolder.trim() === '') return '';
  return sanitizeDownloadSubfolder(downloadFolder);
}

/**
 * Opens the browser's native download location settings (Explorer / Finder / Linux folder chooser)
 * without requesting File System Access read/view permissions on the user's folders.
 * Zero "view files in folder" security prompt is ever triggered.
 */
export function openDownloadFolderSettings(): DownloadFolderSettingsResult {
  return openBrowserDownloadSettingsPage() ? 'opened' : 'unavailable';
}
