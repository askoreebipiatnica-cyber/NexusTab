import { openBrowserDownloadSettingsPage } from '../platform/tabs';
import {
  extByContentType,
  isBlockedNonMediaContentType,
  isLikelyTextOrMarkupBytes,
  isPlaylistUrl,
  isSafePublicMediaUrl,
  safeFilename,
  sanitizeDownloadSubfolder,
} from './videoLoaderParser';

export type DownloadFolderSettingsResult = 'opened' | 'unavailable';

const VL_DIR_DB_NAME = 'nexus_tab_videoloader_handles';
const VL_DIR_DB_VERSION = 1;
const VL_DIR_STORE_NAME = 'handles';
const VL_DIR_KEY = 'video_download_dir';

let inMemoryDirHandle: FileSystemDirectoryHandleLike | null = null;

interface FileSystemPermissionDescriptorLike {
  mode?: 'read' | 'readwrite';
}

export interface FileSystemWritableStreamLike {
  write: (data: Uint8Array | Blob | string) => Promise<void>;
  close: () => Promise<void>;
  abort?: () => Promise<void>;
}

export interface FileSystemFileHandleWriteLike {
  name: string;
  createWritable: () => Promise<FileSystemWritableStreamLike>;
}

export interface FileSystemDirectoryHandleLike {
  name: string;
  queryPermission?: (
    desc?: FileSystemPermissionDescriptorLike
  ) => Promise<PermissionState>;
  requestPermission?: (
    desc?: FileSystemPermissionDescriptorLike
  ) => Promise<PermissionState>;
  getFileHandle: (
    name: string,
    options?: { create?: boolean }
  ) => Promise<FileSystemFileHandleWriteLike>;
}

interface WindowWithDirectoryPicker {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: 'downloads' | 'desktop' | 'documents' | 'videos' | 'music' | 'pictures';
  }) => Promise<FileSystemDirectoryHandleLike>;
  self?: unknown;
  top?: unknown;
}

export type PickDownloadDirectoryResult =
  | { status: 'picked'; folderName: string; handle: FileSystemDirectoryHandleLike }
  | { status: 'cancelled' }
  | { status: 'iframe-blocked' }
  | { status: 'unsupported' }
  | { status: 'error'; message: string };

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
 * - Once cleared (downloadFolder === ''): returns '' so no "NexusTab" subfolder is appended.
 */
export function resolveEffectiveDownloadFolder(downloadFolder: unknown): string {
  if (typeof downloadFolder !== 'string') return 'NexusTab';
  if (downloadFolder.trim() === '') return '';
  return sanitizeDownloadSubfolder(downloadFolder);
}

export interface VideoDownloadDestination {
  folder: string;
  saveAs: boolean;
}

/**
 * Returns true when the Video widget is in browser-independent folder mode
 * (either saveAs is enabled, or downloadFolder was cleared out of "NexusTab").
 */
export function isIndependentFolderMode(
  downloadFolder: unknown,
  saveAs: unknown
): boolean {
  if (saveAs === true) return true;
  return typeof downloadFolder === 'string' && downloadFolder.trim() === '';
}

/**
 * Resolves the effective chrome.downloads destination for the Video widget:
 * - Default right after install: saves into "NexusTab" with saveAs: false.
 * - Independent mode (saveAs: true or cleared downloadFolder): passes
 *   { folder: '', saveAs: true } so Chromium opens the native OS Save As dialog
 *   without touching or depending on browser Downloads settings.
 */
export function resolveVideoDownloadDestination(
  downloadFolder: unknown,
  saveAs: unknown
): VideoDownloadDestination {
  if (isIndependentFolderMode(downloadFolder, saveAs)) {
    return { folder: '', saveAs: true };
  }
  const folder =
    typeof downloadFolder === 'string'
      ? sanitizeDownloadSubfolder(downloadFolder)
      : 'NexusTab';
  return { folder: folder || 'NexusTab', saveAs: false };
}

/**
 * Detects cancellation when the user dismisses the native OS Save As dialog.
 */
export function isUserCancelledDownloadError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /user[_\s-]*cancel/i.test(msg);
}

export function isDirectoryPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as WindowWithDirectoryPicker;
  return typeof w.showDirectoryPicker === 'function';
}

function isRunningInSubframe(): boolean {
  try {
    return typeof window !== 'undefined' && window.self !== window.top;
  } catch {
    return true;
  }
}

function openDirDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(VL_DIR_DB_NAME, VL_DIR_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(VL_DIR_STORE_NAME)) {
        db.createObjectStore(VL_DIR_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveDownloadDirectoryHandle(
  handle: FileSystemDirectoryHandleLike
): Promise<void> {
  inMemoryDirHandle = handle;
  if (typeof indexedDB === 'undefined') return;
  const db = await openDirDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(VL_DIR_STORE_NAME, 'readwrite');
    tx.objectStore(VL_DIR_STORE_NAME).put(handle, VL_DIR_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadSavedDownloadDirectory(): Promise<FileSystemDirectoryHandleLike | null> {
  if (inMemoryDirHandle) {
    return inMemoryDirHandle;
  }
  if (typeof indexedDB === 'undefined' || typeof indexedDB.open !== 'function') {
    return null;
  }
  try {
    const db = await openDirDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(VL_DIR_STORE_NAME, 'readonly');
      const req = tx.objectStore(VL_DIR_STORE_NAME).get(VL_DIR_KEY);
      req.onsuccess = () => {
        db.close();
        const val = req.result as FileSystemDirectoryHandleLike | undefined;
        const valid = val && typeof val.getFileHandle === 'function' ? val : null;
        if (valid) inMemoryDirHandle = valid;
        resolve(valid);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function clearSavedDownloadDirectory(): Promise<void> {
  inMemoryDirHandle = null;
  if (typeof indexedDB === 'undefined' || typeof indexedDB.open !== 'function') {
    return;
  }
  try {
    const db = await openDirDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(VL_DIR_STORE_NAME, 'readwrite');
      tx.objectStore(VL_DIR_STORE_NAME).delete(VL_DIR_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore storage cleanup errors
  }
}

/**
 * Opens the native OS folder picker (Windows Explorer / macOS Finder / Linux)
 * directly on button click, completely independent of browser Downloads settings.
 * Never enumerates, lists, or reads any existing files in the chosen folder.
 */
export async function pickDownloadDirectory(): Promise<PickDownloadDirectoryResult> {
  if (!isDirectoryPickerSupported()) {
    return { status: 'unsupported' };
  }
  const w = window as unknown as WindowWithDirectoryPicker;
  try {
    const handle = await w.showDirectoryPicker!({
      id: 'nexustab-video-dir',
      mode: 'readwrite',
    });
    if (!handle || typeof handle.getFileHandle !== 'function') {
      return { status: 'cancelled' };
    }
    const safeName = sanitizeDownloadSubfolder(handle.name) || handle.name || 'Videos';
    await saveDownloadDirectoryHandle(handle).catch(() => undefined);
    return { status: 'picked', folderName: safeName, handle };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    const msg = err instanceof Error ? err.message : String(err ?? '');
    if (name === 'AbortError') {
      return { status: 'cancelled' };
    }
    if (
      name === 'SecurityError' &&
      (isRunningInSubframe() || /sub frame|cross origin|iframe/i.test(msg))
    ) {
      return { status: 'iframe-blocked' };
    }
    return { status: 'error', message: msg || 'picker-failed' };
  }
}

export async function ensureDirectoryWritePermission(
  handle: FileSystemDirectoryHandleLike
): Promise<boolean> {
  if (typeof handle.queryPermission === 'function') {
    const current = await handle.queryPermission({ mode: 'readwrite' }).catch(() => 'prompt');
    if (current === 'granted') return true;
  } else {
    return true;
  }
  if (typeof handle.requestPermission === 'function') {
    const next = await handle.requestPermission({ mode: 'readwrite' }).catch(() => 'denied');
    return next === 'granted';
  }
  return false;
}

function isAllowedHelperUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === 'http:' &&
      parsed.hostname === '127.0.0.1' &&
      parsed.port === '8765' &&
      /^\/file\/[^/\\]+$/.test(parsed.pathname) &&
      !parsed.pathname.includes('..') &&
      !/%2e|%2f|%5c/i.test(parsed.pathname)
    );
  } catch {
    return false;
  }
}

export interface StreamToDirectoryOptions {
  handle: FileSystemDirectoryHandleLike;
  mediaUrl: string;
  filename: string;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
  onProgress?: (bytesReceived: number, totalBytes: number) => void;
}

export interface StreamToDirectoryResult {
  bytesWritten: number;
  filename: string;
}

/**
 * Streams a validated public (or local helper) media file directly into the user's
 * chosen OS directory handle, bypassing the browser's Downloads folder entirely.
 */
export async function writeMediaStreamToDirectory(
  opts: StreamToDirectoryOptions
): Promise<StreamToDirectoryResult> {
  if (!isSafePublicMediaUrl(opts.mediaUrl) && !isAllowedHelperUrl(opts.mediaUrl)) {
    throw new Error('unsafe-media-url');
  }
  const fetchFn = opts.fetchImpl ?? fetch;
  const response = await fetchFn(opts.mediaUrl, {
    method: 'GET',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    signal: opts.signal,
  });
  if (response.url && !isSafePublicMediaUrl(response.url) && !isAllowedHelperUrl(response.url)) {
    try {
      await response.body?.cancel();
    } catch {
      // Ignore
    }
    throw new Error('unsafe-redirect-url');
  }
  if (!response.ok) {
    try {
      await response.body?.cancel();
    } catch {
      // Ignore
    }
    throw new Error(`http-${response.status}`);
  }

  const contentType = (response.headers.get('content-type') || '').toLowerCase();
  if (
    isBlockedNonMediaContentType(contentType) ||
    isPlaylistUrl(opts.mediaUrl, contentType)
  ) {
    try {
      await response.body?.cancel();
    } catch {
      // Ignore
    }
    const cleanMime = contentType.split(';')[0].trim() || 'playlist';
    throw new Error(`invalid-media-type:${cleanMime}`);
  }

  const totalBytes = Number(response.headers.get('content-length') || 0) || 0;
  const fallbackExt = contentType ? extByContentType(contentType) : '.mp4';
  const cleanName = safeFilename(
    opts.filename,
    fallbackExt,
    contentType.startsWith('video/')
  );

  let writable: FileSystemWritableStreamLike | null = null;
  let bytesWritten = 0;

  const openWritable = async (): Promise<FileSystemWritableStreamLike> => {
    const fileHandle = await opts.handle.getFileHandle(cleanName, { create: true });
    return fileHandle.createWritable();
  };

  try {
    if (response.body && typeof response.body.getReader === 'function') {
      const reader = response.body.getReader();
      let checkedFirstChunk = false;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value && value.byteLength > 0) {
          if (!checkedFirstChunk) {
            checkedFirstChunk = true;
            if (isLikelyTextOrMarkupBytes(value)) {
              try {
                await reader.cancel();
              } catch {
                // Ignore
              }
              throw new Error('invalid-media-type:text-payload');
            }
          }
          if (!writable) {
            writable = await openWritable();
          }
          await writable.write(value);
          bytesWritten += value.byteLength;
          opts.onProgress?.(bytesWritten, totalBytes);
        }
      }
      if (bytesWritten === 0) {
        throw new Error('invalid-media-type:empty-response');
      }
    } else {
      const buf = new Uint8Array(await response.arrayBuffer());
      if (buf.byteLength === 0) {
        throw new Error('invalid-media-type:empty-response');
      }
      if (isLikelyTextOrMarkupBytes(buf)) {
        throw new Error('invalid-media-type:text-payload');
      }
      writable = await openWritable();
      await writable.write(buf);
      bytesWritten = buf.byteLength;
      opts.onProgress?.(bytesWritten, bytesWritten);
    }
    if (writable) {
      await writable.close();
    }
    return { bytesWritten, filename: cleanName };
  } catch (err) {
    if (writable) {
      try {
        await writable.abort?.();
      } catch {
        // Ignore abort errors
      }
    }
    throw err;
  }
}

/**
 * Legacy helper kept exported for unit tests; VideoLoader UI uses pickDownloadDirectory() instead.
 */
export function openDownloadFolderSettings(): DownloadFolderSettingsResult {
  return openBrowserDownloadSettingsPage() ? 'opened' : 'unavailable';
}
