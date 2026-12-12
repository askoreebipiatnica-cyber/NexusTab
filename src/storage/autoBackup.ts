import { NexusAppState } from '../state/types';
import { stripProtectedWorkspaceItemsForStorage } from '../platform/storage';

export const AUTO_BACKUP_DEBOUNCE_MS = 2000;

const DB_NAME = 'nexus_tab_backup_handles';
const DB_VERSION = 1;
const STORE_NAME = 'handles';
const BACKUP_HANDLE_KEY = 'auto_backup_file';

export type AutoBackupStatus =
  | 'unconfigured'
  | 'unsupported'
  | 'active'
  | 'needs-permission'
  | 'error';

export interface AutoBackupStateInfo {
  status: AutoBackupStatus;
  fileName: string | null;
  lastSavedAt: number | null;
}

interface FileSystemPermissionDescriptorLike {
  mode?: 'read' | 'readwrite';
}

interface FileSystemWritableLike {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

export interface FileSystemFileHandleLike {
  name: string;
  queryPermission?: (
    desc?: FileSystemPermissionDescriptorLike
  ) => Promise<PermissionState>;
  requestPermission?: (
    desc?: FileSystemPermissionDescriptorLike
  ) => Promise<PermissionState>;
  createWritable: () => Promise<FileSystemWritableLike>;
}

interface WindowWithFilePicker {
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: Array<{
      description?: string;
      accept: Record<string, string[]>;
    }>;
  }) => Promise<FileSystemFileHandleLike>;
}

export function isFileSystemBackupSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as WindowWithFilePicker;
  return (
    typeof w.showSaveFilePicker === 'function' &&
    typeof indexedDB !== 'undefined'
  );
}

function openHandlesDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveHandleToIndexedDb(
  handle: FileSystemFileHandleLike
): Promise<void> {
  const db = await openHandlesDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(handle, BACKUP_HANDLE_KEY);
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

async function loadHandleFromIndexedDb(): Promise<FileSystemFileHandleLike | null> {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openHandlesDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(BACKUP_HANDLE_KEY);
    req.onsuccess = () => {
      db.close();
      const val = req.result as FileSystemFileHandleLike | undefined;
      resolve(val ?? null);
    };
    req.onerror = () => {
      db.close();
      resolve(null);
    };
  });
}

async function clearHandleFromIndexedDb(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openHandlesDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(BACKUP_HANDLE_KEY);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      resolve();
    };
  });
}

async function writeStateToHandle(
  handle: FileSystemFileHandleLike,
  state: NexusAppState
): Promise<void> {
  const writable = await handle.createWritable();
  try {
    const safeState = stripProtectedWorkspaceItemsForStorage(state);
    const payload = JSON.stringify(
      {
        ...safeState,
        updatedAt: safeState.updatedAt || Date.now(),
      },
      null,
      2
    );
    await writable.write(payload);
  } finally {
    await writable.close();
  }
}

export async function getAutoBackupInfo(): Promise<AutoBackupStateInfo> {
  if (!isFileSystemBackupSupported()) {
    return { status: 'unsupported', fileName: null, lastSavedAt: null };
  }

  try {
    const handle = await loadHandleFromIndexedDb();
    if (!handle) {
      return { status: 'unconfigured', fileName: null, lastSavedAt: null };
    }

    const perm =
      typeof handle.queryPermission === 'function'
        ? await handle.queryPermission({ mode: 'readwrite' })
        : 'granted';

    return {
      status: perm === 'granted' ? 'active' : 'needs-permission',
      fileName: handle.name || 'nexus-tab-backup.json',
      lastSavedAt: null,
    };
  } catch {
    return { status: 'unconfigured', fileName: null, lastSavedAt: null };
  }
}

export async function pickAutoBackupFileAndWrite(
  state: NexusAppState
): Promise<AutoBackupStateInfo | null> {
  if (!isFileSystemBackupSupported()) return null;
  const w = window as unknown as WindowWithFilePicker;
  if (!w.showSaveFilePicker) return null;

  try {
    const handle = await w.showSaveFilePicker({
      suggestedName: 'nexus-tab-backup.json',
      types: [
        {
          description: 'Nexus Tab JSON Backup',
          accept: { 'application/json': ['.json'] },
        },
      ],
    });
    await saveHandleToIndexedDb(handle);
    await writeStateToHandle(handle, state);
    return {
      status: 'active',
      fileName: handle.name || 'nexus-tab-backup.json',
      lastSavedAt: Date.now(),
    };
  } catch (err) {
    // User cancelled picker — detect AbortError across DOMException / cross-realm / Error
    const isAbortError =
      (err instanceof Error && err.name === 'AbortError') ||
      (typeof err === 'object' &&
        err !== null &&
        'name' in err &&
        (err as { name?: unknown }).name === 'AbortError');
    if (isAbortError) {
      return null;
    }
    return { status: 'error', fileName: null, lastSavedAt: null };
  }
}

export async function resumeAutoBackupPermissionAndWrite(
  state: NexusAppState
): Promise<AutoBackupStateInfo> {
  if (!isFileSystemBackupSupported()) {
    return { status: 'unsupported', fileName: null, lastSavedAt: null };
  }

  try {
    const handle = await loadHandleFromIndexedDb();
    if (!handle) {
      return { status: 'unconfigured', fileName: null, lastSavedAt: null };
    }

    const perm =
      typeof handle.requestPermission === 'function'
        ? await handle.requestPermission({ mode: 'readwrite' })
        : 'granted';

    if (perm !== 'granted') {
      return {
        status: 'needs-permission',
        fileName: handle.name || 'nexus-tab-backup.json',
        lastSavedAt: null,
      };
    }

    await writeStateToHandle(handle, state);
    return {
      status: 'active',
      fileName: handle.name || 'nexus-tab-backup.json',
      lastSavedAt: Date.now(),
    };
  } catch {
    return { status: 'error', fileName: null, lastSavedAt: null };
  }
}

export async function writeAutoBackupSilent(
  state: NexusAppState
): Promise<AutoBackupStateInfo> {
  if (!isFileSystemBackupSupported()) {
    return { status: 'unsupported', fileName: null, lastSavedAt: null };
  }

  try {
    const handle = await loadHandleFromIndexedDb();
    if (!handle) {
      return { status: 'unconfigured', fileName: null, lastSavedAt: null };
    }

    const perm =
      typeof handle.queryPermission === 'function'
        ? await handle.queryPermission({ mode: 'readwrite' })
        : 'granted';

    if (perm !== 'granted') {
      return {
        status: 'needs-permission',
        fileName: handle.name || 'nexus-tab-backup.json',
        lastSavedAt: null,
      };
    }

    await writeStateToHandle(handle, state);
    return {
      status: 'active',
      fileName: handle.name || 'nexus-tab-backup.json',
      lastSavedAt: Date.now(),
    };
  } catch {
    return { status: 'error', fileName: null, lastSavedAt: null };
  }
}

export async function disconnectAutoBackup(): Promise<AutoBackupStateInfo> {
  await clearHandleFromIndexedDb();
  return {
    status: isFileSystemBackupSupported() ? 'unconfigured' : 'unsupported',
    fileName: null,
    lastSavedAt: null,
  };
}
