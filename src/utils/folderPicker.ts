import { sanitizeDownloadSubfolder } from './videoLoaderParser';

export interface FolderPickerResult {
  status: 'picked' | 'cancelled' | 'unsupported';
  folderName: string;
}

interface DirectoryPickerHandle {
  name?: string;
}

interface WindowWithDirectoryPicker {
  showDirectoryPicker?: (options?: {
    mode?: 'read' | 'readwrite';
    id?: string;
    startIn?: 'downloads' | 'documents' | 'videos' | 'music' | 'desktop';
  }) => Promise<DirectoryPickerHandle>;
}

/**
 * Extracts and sanitizes the top-level directory name from a webkitRelativePath
 * string (e.g. "My Videos/clip.mp4" -> "My Videos").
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
    // Accessing window.top.location.href throws SecurityError across origins
    void window.top?.location?.href;
    return false;
  } catch {
    return true;
  }
}

function openLegacyDirectoryInput(): Promise<FolderPickerResult> {
  if (typeof document === 'undefined') {
    return Promise.resolve({ status: 'unsupported', folderName: '' });
  }

  return new Promise<FolderPickerResult>((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.setAttribute('webkitdirectory', '');
    input.setAttribute('directory', '');
    (input as HTMLInputElement & { webkitdirectory?: boolean }).webkitdirectory = true;
    input.style.position = 'fixed';
    input.style.left = '-9999px';
    input.style.top = '-9999px';
    input.style.width = '1px';
    input.style.height = '1px';
    input.style.opacity = '0';
    input.setAttribute('aria-hidden', 'true');
    input.tabIndex = -1;

    let settled = false;
    const cleanup = () => {
      input.removeEventListener('change', onChange);
      input.removeEventListener('cancel', onCancel);
      window.removeEventListener('focus', onWindowFocus);
      if (input.parentNode) {
        input.parentNode.removeChild(input);
      }
    };
    const finish = (result: FolderPickerResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(result);
    };

    const onChange = () => {
      const files = input.files;
      if (!files || files.length === 0) {
        finish({ status: 'cancelled', folderName: '' });
        return;
      }
      const first = files[0] as File & { webkitRelativePath?: string };
      const picked = extractPickedFolderName(first?.webkitRelativePath || '');
      if (picked) {
        finish({ status: 'picked', folderName: picked });
      } else {
        finish({ status: 'cancelled', folderName: '' });
      }
    };

    const onCancel = () => {
      finish({ status: 'cancelled', folderName: '' });
    };

    // Fallback cleanup for browsers that do not fire the 'cancel' event on file inputs
    const onWindowFocus = () => {
      window.setTimeout(() => {
        if (!settled && (!input.files || input.files.length === 0)) {
          finish({ status: 'cancelled', folderName: '' });
        }
      }, 600);
    };

    input.addEventListener('change', onChange, { once: true });
    input.addEventListener('cancel', onCancel, { once: true });
    window.addEventListener('focus', onWindowFocus, { once: true });

    document.body.appendChild(input);
    try {
      input.click();
    } catch {
      finish({ status: 'unsupported', folderName: '' });
    }
  });
}

/**
 * Opens the native OS folder chooser (Windows Explorer / macOS Finder / Linux file manager).
 * Prefers `window.showDirectoryPicker` when running top-level (e.g., Chrome Extension New Tab),
 * starting in the user's Downloads directory; falls back synchronously to `<input type="file" webkitdirectory />`
 * in iframes or browsers without the File System Access API so user gesture activation is preserved.
 */
export async function pickDownloadFolderWithOsDialog(): Promise<FolderPickerResult> {
  if (typeof window === 'undefined') {
    return { status: 'unsupported', folderName: '' };
  }

  const win = window as unknown as WindowWithDirectoryPicker;
  const canUseModernPicker =
    !isCrossOriginSubframe() && typeof win.showDirectoryPicker === 'function';

  if (canUseModernPicker) {
    try {
      const handle = await win.showDirectoryPicker!({
        mode: 'read',
        id: 'nexustab-videoloader-folder',
        startIn: 'downloads',
      });
      const picked = sanitizeDownloadSubfolder(handle?.name ?? '');
      if (picked) {
        return { status: 'picked', folderName: picked };
      }
      return { status: 'cancelled', folderName: '' };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { status: 'cancelled', folderName: '' };
      }
      // Fall through to legacy OS directory input when blocked or unavailable
    }
  }

  return openLegacyDirectoryInput();
}
