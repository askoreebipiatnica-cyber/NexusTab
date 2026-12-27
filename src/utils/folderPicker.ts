import { safeFilename, sanitizeDownloadSubfolder } from './videoLoaderParser';

export interface FolderPickerResult {
  status: 'picked' | 'cancelled' | 'unsupported';
  reason?: 'iframe_blocked' | 'browser_unsupported' | 'picker_error';
  folderName: string;
  handle: FileSystemDirectoryHandle | null;
}

const VL_FS_DB_NAME = 'nexustab_vl_fs_v1';
const VL_FS_STORE_NAME = 'handles';
const VL_FS_DIR_KEY = 'downloadDir';
export const VL_FOLDER_CHANGED_EVENT = 'nexus-vl-folder-changed';

export interface DirectoryPickerOptions {
  mode?: 'read' | 'readwrite';
  id?: string;
  startIn?: 'downloads' | 'documents' | 'videos' | 'music' | 'desktop';
}

interface WindowWithDirectoryPicker {
  showDirectoryPicker?: (
    options?: DirectoryPickerOptions
  ) => Promise<FileSystemDirectoryHandle>;
}

/**
 * Returns progressively simpler options for showDirectoryPicker() so browsers
 * that reject `id` or `startIn: 'downloads'` still open the native OS Explorer.
 */
export function buildDirectoryPickerOptionSequence(): DirectoryPickerOptions[] {
  return [
    {
      mode: 'readwrite',
      id: 'nexustab-videoloader-folder',
      startIn: 'downloads',
    },
    {
      mode: 'readwrite',
      startIn: 'downloads',
    },
    {
      mode: 'readwrite',
    },
  ];
}

interface HandleWithPermission {
  queryPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
}

/**
 * Generates a collision-free filename within a directory (e.g. "clip (1).mp4").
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

function isCrossOriginSubframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.self === window.top) return false;
    void window.top?.location?.href;
    return false;
  } catch {
    return true;
  }
}

function openFsDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(VL_FS_DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(VL_FS_STORE_NAME)) {
          db.createObjectStore(VL_FS_STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function notifyFolderChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(VL_FOLDER_CHANGED_EVENT));
  }
}

export async function saveDownloadDirectoryHandle(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  const db = await openFsDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VL_FS_STORE_NAME, 'readwrite');
      tx.objectStore(VL_FS_STORE_NAME).put(handle, VL_FS_DIR_KEY);
      tx.oncomplete = () => {
        db.close();
        notifyFolderChanged();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
    } catch {
      db.close();
      resolve(false);
    }
  });
}

export async function getSavedDownloadDirectoryHandle(): Promise<FileSystemDirectoryHandle | null> {
  const db = await openFsDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(VL_FS_STORE_NAME, 'readonly');
      const req = tx.objectStore(VL_FS_STORE_NAME).get(VL_FS_DIR_KEY);
      req.onsuccess = () => {
        const val = req.result as FileSystemDirectoryHandle | undefined;
        db.close();
        resolve(val && typeof val.getFileHandle === 'function' ? val : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function clearSavedDownloadDirectoryHandle(): Promise<void> {
  const db = await openFsDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(VL_FS_STORE_NAME, 'readwrite');
      tx.objectStore(VL_FS_STORE_NAME).delete(VL_FS_DIR_KEY);
      tx.oncomplete = () => {
        db.close();
        notifyFolderChanged();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export async function ensureDirectoryWritePermission(
  handle: FileSystemDirectoryHandle
): Promise<boolean> {
  const permHandle = handle as unknown as HandleWithPermission;
  try {
    if (typeof permHandle.queryPermission === 'function') {
      const state = await permHandle.queryPermission({ mode: 'readwrite' });
      if (state === 'granted') return true;
    }
    if (typeof permHandle.requestPermission === 'function') {
      const state = await permHandle.requestPermission({ mode: 'readwrite' });
      return state === 'granted';
    }
    return true;
  } catch {
    return false;
  }
}

export async function getUniqueFileHandle(
  dirHandle: FileSystemDirectoryHandle,
  candidateName: string
): Promise<{ fileName: string; fileHandle: FileSystemFileHandle }> {
  const existing = new Set<string>();
  const iterHandle = dirHandle as unknown as {
    keys?: () => AsyncIterable<string>;
  };
  if (typeof iterHandle.keys === 'function') {
    try {
      for await (const name of iterHandle.keys()) {
        existing.add(name);
      }
    } catch {
      // Fallback to direct probing below
    }
  }
  const uniqueName = formatUniqueFilename(candidateName, existing);
  const fileHandle = await dirHandle.getFileHandle(uniqueName, { create: true });
  return { fileName: uniqueName, fileHandle };
}

export function isOsFolderPickerSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const win = window as unknown as WindowWithDirectoryPicker;
  return !isCrossOriginSubframe() && typeof win.showDirectoryPicker === 'function';
}

/**
 * Opens the real native OS folder chooser (Windows Explorer / macOS Finder / Linux file manager)
 * with readwrite access so downloaded videos save directly into the exact folder selected by the user.
 * Must be called directly inside a click handler with NO prior await so user activation stays valid.
 * Never opens the misleading "<input webkitdirectory>" file-upload prompt.
 */
export async function pickDownloadFolderWithOsDialog(): Promise<FolderPickerResult> {
  if (typeof window === 'undefined') {
    return {
      status: 'unsupported',
      reason: 'browser_unsupported',
      folderName: '',
      handle: null,
    };
  }

  const win = window as unknown as WindowWithDirectoryPicker;
  if (typeof win.showDirectoryPicker !== 'function') {
    return {
      status: 'unsupported',
      reason: 'browser_unsupported',
      folderName: '',
      handle: null,
    };
  }

  if (isCrossOriginSubframe()) {
    return {
      status: 'unsupported',
      reason: 'iframe_blocked',
      folderName: '',
      handle: null,
    };
  }

  const attempts = buildDirectoryPickerOptionSequence();
  let lastError: unknown = null;

  for (const options of attempts) {
    try {
      const handle = await win.showDirectoryPicker(options);
      const rawName = (handle?.name || '').trim();
      const safeName = sanitizeDownloadSubfolder(rawName) || rawName;
      if (safeName && handle) {
        await saveDownloadDirectoryHandle(handle);
        return { status: 'picked', folderName: safeName, handle };
      }
      return { status: 'cancelled', folderName: '', handle: null };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled', folderName: '', handle: null };
      }
      lastError = err;
      // Only retry simpler options when browser rejects option fields (TypeError)
      if (!(err instanceof TypeError)) {
        break;
      }
    }
  }

  if (
    lastError instanceof DOMException &&
    lastError.name === 'SecurityError' &&
    typeof window !== 'undefined' &&
    window.self !== window.top
  ) {
    return {
      status: 'unsupported',
      reason: 'iframe_blocked',
      folderName: '',
      handle: null,
    };
  }

  return {
    status: 'unsupported',
    reason: 'picker_error',
    folderName: '',
    handle: null,
  };
}
