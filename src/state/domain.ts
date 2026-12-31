import {
  BookmarkTile,
  BrowserTabItem,
  FolderTile,
  NexusAppState,
  SearchEngineConfig,
  SearchEngineId,
  SpeedDialItem,
  Workspace,
} from './types';
import { generateUniqueId } from '../utils/id';

export const SEARCH_ENGINES: Record<SearchEngineId, SearchEngineConfig> = {
  google: {
    id: 'google',
    name: 'Google',
    searchUrl: 'https://www.google.com/search?q=',
    accentColor: '#4285F4',
  },
  yandex: {
    id: 'yandex',
    name: 'Яндекс',
    searchUrl: 'https://ya.ru/search/?text=',
    accentColor: '#FC3F1D',
  },
  duckduckgo: {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    searchUrl: 'https://duckduckgo.com/?q=',
    accentColor: '#DE5833',
  },
  bing: {
    id: 'bing',
    name: 'Bing',
    searchUrl: 'https://www.bing.com/search?q=',
    accentColor: '#008373',
  },
  perplexity: {
    id: 'perplexity',
    name: 'Perplexity',
    searchUrl: 'https://www.perplexity.ai/search?q=',
    accentColor: '#20B8CD',
  },
};

export interface WallpaperPreset {
  id: string;
  name: string;
  cssGradient: string;
  previewGradient: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'sequoia-twilight',
    name: 'Океан',
    cssGradient:
      'radial-gradient(62% 54% at 15% 18%, rgba(59, 130, 246, 0.44) 0%, transparent 64%), radial-gradient(58% 52% at 84% 16%, rgba(99, 102, 241, 0.40) 0%, transparent 64%), radial-gradient(54% 46% at 54% 44%, rgba(56, 189, 248, 0.16) 0%, transparent 68%), radial-gradient(60% 52% at 78% 86%, rgba(79, 70, 229, 0.22) 0%, transparent 64%), linear-gradient(145deg, #0b1224 0%, #161b3e 48%, #070b15 100%)',
    previewGradient:
      'radial-gradient(70% 70% at 18% 22%, rgba(59, 130, 246, 0.78) 0%, transparent 66%), radial-gradient(68% 64% at 84% 24%, rgba(99, 102, 241, 0.72) 0%, transparent 66%), radial-gradient(58% 52% at 54% 82%, rgba(56, 189, 248, 0.28) 0%, transparent 68%), linear-gradient(145deg, #0b1224 0%, #1e1b4b 54%, #070b15 100%)',
  },
  {
    id: 'sequoia-day',
    name: 'Светлое небо',
    cssGradient:
      'radial-gradient(64% 58% at 14% 14%, rgba(125, 211, 252, 0.56) 0%, transparent 66%), radial-gradient(58% 54% at 86% 18%, rgba(165, 180, 252, 0.50) 0%, transparent 64%), radial-gradient(52% 48% at 74% 82%, rgba(167, 243, 208, 0.34) 0%, transparent 64%), radial-gradient(56% 50% at 24% 84%, rgba(253, 230, 138, 0.36) 0%, transparent 64%), linear-gradient(135deg, #f2f8ff 0%, #e4f1fe 46%, #efeafe 100%)',
    previewGradient:
      'radial-gradient(70% 70% at 18% 20%, #bae6fd 0%, transparent 68%), radial-gradient(65% 65% at 85% 24%, #c7d2fe 0%, transparent 66%), radial-gradient(60% 60% at 62% 85%, #d1fae5 0%, transparent 66%), linear-gradient(135deg, #f0f9ff 0%, #e0f2fe 50%, #ede9fe 100%)',
  },
  {
    id: 'amoled-obsidian',
    name: 'AMOLED Obsidian',
    cssGradient:
      'radial-gradient(64% 46% at 24% 12%, rgba(56, 189, 248, 0.14) 0%, transparent 66%), radial-gradient(56% 48% at 78% 18%, rgba(99, 102, 241, 0.11) 0%, transparent 64%), radial-gradient(58% 42% at 62% 88%, rgba(148, 163, 184, 0.08) 0%, transparent 64%), linear-gradient(180deg, #000000 0%, #03050a 56%, #000000 100%)',
    previewGradient:
      'radial-gradient(72% 58% at 24% 18%, rgba(56, 189, 248, 0.28) 0%, transparent 66%), radial-gradient(62% 56% at 80% 78%, rgba(99, 102, 241, 0.22) 0%, transparent 66%), linear-gradient(135deg, #000000 0%, #070b14 60%, #000000 100%)',
  },
  {
    id: 'nordic-frost',
    name: 'Nordic Frost',
    cssGradient:
      'radial-gradient(64% 56% at 18% 18%, rgba(136, 192, 208, 0.32) 0%, transparent 64%), radial-gradient(56% 52% at 86% 24%, rgba(129, 161, 193, 0.28) 0%, transparent 62%), radial-gradient(60% 48% at 52% 88%, rgba(143, 188, 187, 0.22) 0%, transparent 66%), radial-gradient(48% 54% at 18% 82%, rgba(94, 129, 172, 0.22) 0%, transparent 62%), linear-gradient(145deg, #272d38 0%, #373f4f 50%, #20252f 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(136, 192, 208, 0.56) 0%, transparent 66%), radial-gradient(64% 62% at 84% 76%, rgba(143, 188, 187, 0.38) 0%, transparent 66%), linear-gradient(140deg, #272d38 0%, #3b4252 54%, #20252f 100%)',
  },
  {
    id: 'sonoma-dusk',
    name: 'Закат',
    cssGradient:
      'radial-gradient(64% 56% at 16% 18%, rgba(251, 146, 60, 0.34) 0%, transparent 64%), radial-gradient(58% 52% at 86% 24%, rgba(244, 63, 94, 0.28) 0%, transparent 64%), radial-gradient(62% 48% at 54% 88%, rgba(168, 85, 247, 0.22) 0%, transparent 66%), radial-gradient(48% 52% at 20% 80%, rgba(234, 88, 12, 0.16) 0%, transparent 62%), linear-gradient(145deg, #261526 0%, #391c37 48%, #181022 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(251, 146, 60, 0.62) 0%, transparent 66%), radial-gradient(66% 62% at 84% 26%, rgba(244, 63, 94, 0.50) 0%, transparent 66%), radial-gradient(60% 54% at 54% 88%, rgba(168, 85, 247, 0.34) 0%, transparent 66%), linear-gradient(145deg, #261526 0%, #3b1d38 52%, #181022 100%)',
  },
  {
    id: 'evergreen-forest',
    name: 'Evergreen Forest',
    cssGradient:
      'radial-gradient(64% 54% at 16% 18%, rgba(16, 185, 129, 0.26) 0%, transparent 64%), radial-gradient(56% 52% at 84% 22%, rgba(20, 184, 166, 0.20) 0%, transparent 64%), radial-gradient(60% 48% at 62% 86%, rgba(52, 211, 153, 0.16) 0%, transparent 66%), radial-gradient(48% 50% at 22% 82%, rgba(6, 78, 59, 0.34) 0%, transparent 62%), linear-gradient(145deg, #0d1814 0%, #172821 52%, #09110e 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(16, 185, 129, 0.52) 0%, transparent 66%), radial-gradient(66% 62% at 86% 24%, rgba(20, 184, 166, 0.38) 0%, transparent 66%), linear-gradient(145deg, #0d1814 0%, #1a2e25 54%, #09110e 100%)',
  },
  {
    id: 'midnight-indigo',
    name: 'Midnight Indigo',
    cssGradient:
      'radial-gradient(64% 56% at 16% 18%, rgba(99, 102, 241, 0.30) 0%, transparent 64%), radial-gradient(56% 50% at 84% 20%, rgba(139, 92, 246, 0.24) 0%, transparent 64%), radial-gradient(58% 48% at 64% 86%, rgba(56, 189, 248, 0.20) 0%, transparent 66%), radial-gradient(48% 52% at 22% 80%, rgba(67, 56, 202, 0.22) 0%, transparent 64%), linear-gradient(145deg, #0b0e22 0%, #161a3c 50%, #070916 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(99, 102, 241, 0.58) 0%, transparent 66%), radial-gradient(66% 62% at 84% 24%, rgba(139, 92, 246, 0.44) 0%, transparent 66%), radial-gradient(60% 54% at 60% 88%, rgba(56, 189, 248, 0.32) 0%, transparent 66%), linear-gradient(145deg, #0b0e22 0%, #1e1b4b 54%, #070916 100%)',
  },
  {
    id: 'warm-paper',
    name: 'Warm Paper',
    cssGradient:
      'radial-gradient(64% 56% at 16% 16%, rgba(251, 191, 36, 0.24) 0%, transparent 66%), radial-gradient(58% 52% at 86% 20%, rgba(245, 158, 11, 0.16) 0%, transparent 64%), radial-gradient(60% 52% at 76% 84%, rgba(200, 90, 50, 0.18) 0%, transparent 64%), radial-gradient(54% 48% at 22% 86%, rgba(214, 190, 158, 0.42) 0%, transparent 64%), linear-gradient(135deg, #f8f3e8 0%, #efe6d4 50%, #e7d8c2 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 20%, rgba(251, 191, 36, 0.36) 0%, transparent 66%), radial-gradient(66% 62% at 84% 78%, rgba(200, 90, 50, 0.32) 0%, transparent 66%), linear-gradient(135deg, #f8f3e8 0%, #e8d9c4 56%, #dcc6ad 100%)',
  },
  {
    id: 'cupertino-slate',
    name: 'Graphite Mono',
    cssGradient:
      'radial-gradient(64% 56% at 18% 18%, rgba(161, 161, 170, 0.22) 0%, transparent 64%), radial-gradient(56% 52% at 84% 22%, rgba(113, 113, 122, 0.20) 0%, transparent 64%), radial-gradient(60% 48% at 56% 86%, rgba(82, 82, 91, 0.24) 0%, transparent 66%), radial-gradient(48% 52% at 24% 82%, rgba(212, 212, 216, 0.08) 0%, transparent 64%), linear-gradient(145deg, #141417 0%, #232327 50%, #09090b 100%)',
    previewGradient:
      'radial-gradient(70% 66% at 18% 22%, rgba(212, 212, 216, 0.34) 0%, transparent 66%), radial-gradient(66% 62% at 84% 78%, rgba(82, 82, 91, 0.42) 0%, transparent 66%), linear-gradient(145deg, #141417 0%, #27272a 54%, #09090b 100%)',
  },
];

const FORBIDDEN_SCHEME_REGEX =
  /^(javascript|data|vbscript|file|blob|about|chrome|chrome-extension|edge|moz-extension|view-source):/i;

/**
 * Validate and sanitize a raw URL string into a strict `http:` or `https:` URL.
 * Returns `null` if the URL uses a forbidden scheme (`javascript:`, `data:`, `vbscript:`, `file:`, etc.)
 * or cannot be parsed into a valid HTTP(S) URL with a non-empty hostname.
 */
export function sanitizeHttpUrl(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  // Strip control characters and leading/trailing whitespace
  const cleaned = raw.replace(/[\u0000-\u001F\u007F]+/g, '').trim();
  if (!cleaned) return null;

  if (FORBIDDEN_SCHEME_REGEX.test(cleaned)) {
    return null;
  }

  let candidate = cleaned;
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(cleaned)) {
    if (!/^https?:\/\//i.test(cleaned)) {
      return null;
    }
  } else {
    candidate = `https://${cleaned.replace(/^\/+/, '')}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || parsed.hostname.trim().length === 0) {
      return null;
    }
    // Preserve clean user-entered string when no path/query was added, or return normalized href
    if (
      parsed.pathname === '/' &&
      !parsed.search &&
      !parsed.hash &&
      !candidate.endsWith('/')
    ) {
      return `${parsed.protocol}//${parsed.host}`;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Check whether a URL string is a valid, safe HTTP/HTTPS URL.
 */
export function isSafeHttpUrl(raw: string): boolean {
  return sanitizeHttpUrl(raw) !== null;
}

/**
 * Normalize a raw user URL into a valid https/http URL.
 * Falls back to `https://example.com` if the input is empty or uses a forbidden protocol.
 */
export function normalizeUrl(raw: string): string {
  return sanitizeHttpUrl(raw) ?? 'https://example.com';
}

/**
 * Safely open an HTTP/HTTPS URL in either a new tab (`noopener,noreferrer`) or current tab.
 * Blocks any non-HTTP(S) scheme (`javascript:`, `data:`, `vbscript:`, `file:`).
 */
export function openSafeHttpUrl(
  rawUrl: string,
  openInNewTab: boolean = true
): boolean {
  const safeUrl = sanitizeHttpUrl(rawUrl);
  if (!safeUrl) return false;

  if (openInNewTab) {
    const g = globalThis as unknown as {
      chrome?: {
        tabs?: {
          create?: (props: { url: string; active?: boolean }) => void;
        };
      };
    };
    if (g.chrome?.tabs && typeof g.chrome.tabs.create === 'function') {
      try {
        g.chrome.tabs.create({ url: safeUrl, active: true });
        return true;
      } catch {
        // Fall back to window.open
      }
    }
    window.open(safeUrl, '_blank', 'noopener,noreferrer');
  } else {
    window.location.assign(safeUrl);
  }
  return true;
}

/**
 * Extract clean hostname from URL string without 'www.' prefix.
 */
export function extractDomain(url: string): string {
  const safe = sanitizeHttpUrl(url);
  if (safe) {
    try {
      const parsed = new URL(safe);
      return parsed.hostname.replace(/^www\./i, '');
    } catch {
      // Fall through
    }
  }
  return (
    url
      .replace(/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\/(www\.)?/i, '')
      .split('/')[0]
      .trim() || 'site'
  );
}

/**
 * Generate 1-2 uppercase initials for a bookmark title or domain.
 */
export function getDomainInitials(title: string, url: string): string {
  const cleanTitle = title.trim();
  if (cleanTitle.length > 0) {
    const words = cleanTitle.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return cleanTitle.slice(0, 2).toUpperCase();
  }
  const domain = extractDomain(url);
  return domain.slice(0, 2).toUpperCase();
}

/**
 * Deterministic macOS icon gradient generated from domain string hash.
 */
export function getDeterministicGradient(url: string): {
  background: string;
  primaryColor: string;
} {
  const domain = extractDomain(url);
  let hash = 0;
  for (let i = 0; i < domain.length; i++) {
    hash = domain.charCodeAt(i) + ((hash << 5) - hash);
  }
  const palettes: Array<[string, string]> = [
    ['#2563EB', '#1D4ED8'],
    ['#0284C7', '#0369A1'],
    ['#0D9488', '#0F766E'],
    ['#E11D48', '#BE123C'],
    ['#EA580C', '#C2410C'],
    ['#4F46E5', '#3730A3'],
    ['#059669', '#047857'],
    ['#D97706', '#B45309'],
    ['#334155', '#0F172A'],
  ];
  const index = Math.abs(hash) % palettes.length;
  const [c1, c2] = palettes[index];
  return {
    background: `linear-gradient(145deg, ${c1} 0%, ${c2} 100%)`,
    primaryColor: c1,
  };
}

/**
 * Resolve favicon URL with Chrome Extension MV3 `_favicon` support and public fallback.
 */
export function getFaviconCandidates(url: string, isExtensionRuntime: boolean): string[] {
  const normalized = normalizeUrl(url);
  const domain = extractDomain(normalized);
  const candidates: string[] = [];

  const g = globalThis as unknown as {
    chrome?: {
      runtime?: {
        getURL?: (path: string) => string;
      };
    };
  };

  if (isExtensionRuntime && g.chrome?.runtime?.getURL) {
    const extFavicon = new URL(g.chrome.runtime.getURL('/_favicon/'));
    extFavicon.searchParams.set('pageUrl', normalized);
    extFavicon.searchParams.set('size', '64');
    candidates.push(extFavicon.toString());
  }

  candidates.push(`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=256`);
  candidates.push(`https://icons.duckduckgo.com/ip3/${encodeURIComponent(domain)}.ico`);
  return candidates;
}

/**
 * Reorder Speed Dial items by moving sourceId to targetId's position.
 */
export function reorderSpeedDialItems(
  items: SpeedDialItem[],
  sourceId: string,
  targetId: string
): SpeedDialItem[] {
  if (sourceId === targetId) return items;
  const sourceIndex = items.findIndex((item) => item.id === sourceId);
  const targetIndex = items.findIndex((item) => item.id === targetId);
  if (sourceIndex === -1 || targetIndex === -1) return items;

  const updated = [...items];
  const [moved] = updated.splice(sourceIndex, 1);
  updated.splice(targetIndex, 0, moved);
  return updated;
}

/**
 * Apply an explicit ordered list of item IDs to a workspace's items array,
 * preserving any items not present in `orderedIds` at the end safely.
 */
export function applySpeedDialItemsOrder(
  items: SpeedDialItem[],
  orderedIds: ReadonlyArray<string>
): SpeedDialItem[] {
  if (items.length <= 1 || orderedIds.length === 0) return items;
  const byId = new Map(items.map((item) => [item.id, item]));
  const result: SpeedDialItem[] = [];
  const seen = new Set<string>();

  for (const id of orderedIds) {
    const item = byId.get(id);
    if (item && !seen.has(id)) {
      result.push(item);
      seen.add(id);
    }
  }

  for (const item of items) {
    if (!seen.has(item.id)) {
      result.push(item);
    }
  }

  const unchanged =
    result.length === items.length &&
    result.every((item, idx) => item.id === items[idx].id);
  return unchanged ? items : result;
}

/**
 * Group a dragged tile onto a target tile to create a macOS Launchpad folder or append to an existing folder.
 */
export function mergeItemsIntoFolder(
  items: SpeedDialItem[],
  sourceId: string,
  targetId: string,
  defaultFolderName: string,
  folderIdGenerator: () => string = () => generateUniqueId('folder')
): SpeedDialItem[] {
  if (sourceId === targetId) return items;
  const sourceItem = items.find((i) => i.id === sourceId);
  const targetItem = items.find((i) => i.id === targetId);

  if (!sourceItem || !targetItem) return items;
  // Only bookmark items can be dragged into folders
  if (sourceItem.type !== 'bookmark') return items;

  if (targetItem.type === 'folder') {
    return items
      .filter((i) => i.id !== sourceId)
      .map((i) => {
        if (i.id === targetId && i.type === 'folder') {
          return {
            ...i,
            children: [...i.children, sourceItem],
          };
        }
        return i;
      });
  }

  // Both source and target are bookmarks -> create a new folder at target's index
  const newFolder: FolderTile = {
    id: folderIdGenerator(),
    type: 'folder',
    title: defaultFolderName,
    children: [targetItem, sourceItem],
  };

  return items
    .filter((i) => i.id !== sourceId)
    .map((i) => (i.id === targetId ? newFolder : i));
}

/**
 * Extract a bookmark from inside a folder back onto the root workspace grid.
 * If the folder becomes empty, remove the folder.
 */
export function extractBookmarkFromFolder(
  items: SpeedDialItem[],
  folderId: string,
  bookmarkId: string
): SpeedDialItem[] {
  const folder = items.find(
    (i): i is FolderTile => i.id === folderId && i.type === 'folder'
  );
  if (!folder) return items;
  const bookmark = folder.children.find((b) => b.id === bookmarkId);
  if (!bookmark) return items;

  const updatedItems: SpeedDialItem[] = [];
  for (const item of items) {
    if (item.id === folderId && item.type === 'folder') {
      const remaining = item.children.filter((b) => b.id !== bookmarkId);
      if (remaining.length > 0) {
        updatedItems.push({ ...item, children: remaining });
      }
      updatedItems.push(bookmark);
    } else {
      updatedItems.push(item);
    }
  }
  return updatedItems;
}

export const SPEEDDIAL_ITEM_DRAG_MIME = 'application/x-nexus-speeddial-item';

export function isWorkspaceProtected(workspace?: Workspace | null): boolean {
  return Boolean(workspace && workspace.id !== TRASH_WORKSPACE_ID && workspace.isProtected);
}

export function isWorkspaceLocked(
  workspace?: Workspace | null,
  unlockedWorkspaceIds?: ReadonlySet<string>
): boolean {
  if (!isWorkspaceProtected(workspace) || !workspace) {
    return false;
  }
  if (!unlockedWorkspaceIds) {
    return true;
  }
  return !unlockedWorkspaceIds.has(workspace.id);
}

export interface MoveSpeedDialItemResult {
  workspaces: Workspace[];
  moved: boolean;
  blockedReason?: 'locked-source' | 'locked-target';
  movedItem?: SpeedDialItem;
  targetWorkspace?: Workspace;
}

/**
 * Immutably move a top-level Speed Dial item (bookmark or folder) from one workspace
 * to the end of another workspace without altering workspace order or switching tabs.
 * Refuses moving into or out of a currently locked protected workspace.
 */
export function moveSpeedDialItemToWorkspace(
  workspaces: Workspace[],
  sourceWorkspaceId: string,
  targetWorkspaceId: string,
  itemId: string,
  unlockedWorkspaceIds?: ReadonlySet<string>
): MoveSpeedDialItemResult {
  if (!itemId || !sourceWorkspaceId || !targetWorkspaceId || sourceWorkspaceId === targetWorkspaceId) {
    return { workspaces, moved: false };
  }

  const sourceWs = workspaces.find((ws) => ws.id === sourceWorkspaceId);
  const targetWs = workspaces.find((ws) => ws.id === targetWorkspaceId);
  if (!sourceWs || !targetWs) {
    return { workspaces, moved: false };
  }

  if (isWorkspaceLocked(sourceWs, unlockedWorkspaceIds)) {
    return {
      workspaces,
      moved: false,
      blockedReason: 'locked-source',
      targetWorkspace: targetWs,
    };
  }

  if (isWorkspaceLocked(targetWs, unlockedWorkspaceIds)) {
    return {
      workspaces,
      moved: false,
      blockedReason: 'locked-target',
      targetWorkspace: targetWs,
    };
  }

  const itemToMove = sourceWs.items.find((item) => item.id === itemId);
  if (!itemToMove) {
    return { workspaces, moved: false };
  }

  const updatedWorkspaces = workspaces.map((ws) => {
    if (ws.id === sourceWorkspaceId) {
      return {
        ...ws,
        items: ws.items.filter((item) => item.id !== itemId),
      };
    }
    if (ws.id === targetWorkspaceId) {
      return {
        ...ws,
        items: [...ws.items, itemToMove],
      };
    }
    return ws;
  });

  return {
    workspaces: updatedWorkspaces,
    moved: true,
    movedItem: itemToMove,
    targetWorkspace: targetWs,
  };
}

export const TRASH_WORKSPACE_ID = 'ws-trash';

/**
 * Strip protocol and leading `www.` cleanly from any URL for tile subtitle display.
 */
export function formatCleanDomain(url: string): string {
  return extractDomain(url).replace(/^www\./i, '');
}

/**
 * Ensure the system Trash workspace (`ws-trash`) exists at the end of `workspaces`
 * when migrating saved state from earlier versions.
 */
export function ensureTrashWorkspace(
  workspaces: Workspace[],
  trashName: string = 'Корзина'
): Workspace[] {
  if (workspaces.some((ws) => ws.id === TRASH_WORKSPACE_ID)) {
    return workspaces;
  }
  return [
    ...workspaces,
    {
      id: TRASH_WORKSPACE_ID,
      name: trashName,
      icon: 'trash',
      items: [],
    },
  ];
}

/**
 * Soft-delete an item (or child bookmark inside a folder) by moving it into `ws-trash`.
 * When deleting directly inside `ws-trash` (or when `ws-trash` does not exist),
 * permanently remove the item.
 */
export function deleteOrTrashSpeedDialItem(
  workspaces: Workspace[],
  sourceWorkspaceId: string,
  itemId: string,
  folderId?: string
): Workspace[] {
  const hasTrashWorkspace = workspaces.some((ws) => ws.id === TRASH_WORKSPACE_ID);
  const isPermanentDelete =
    sourceWorkspaceId === TRASH_WORKSPACE_ID || !hasTrashWorkspace;

  let trashedItem: SpeedDialItem | null = null;

  const afterRemoval = workspaces.map((ws) => {
    if (ws.id !== sourceWorkspaceId) return ws;

    if (folderId) {
      const nextItems = ws.items
        .map((item) => {
          if (item.id === folderId && item.type === 'folder') {
            const targetChild = item.children.find((c) => c.id === itemId);
            if (targetChild) {
              trashedItem = targetChild;
            }
            return {
              ...item,
              children: item.children.filter((c) => c.id !== itemId),
            };
          }
          return item;
        })
        .filter((item) => !(item.type === 'folder' && item.children.length === 0));
      return { ...ws, items: nextItems };
    }

    const found = ws.items.find((item) => item.id === itemId);
    if (found) {
      trashedItem = found;
    }
    return {
      ...ws,
      items: ws.items.filter((item) => item.id !== itemId),
    };
  });

  if (isPermanentDelete || !trashedItem) {
    return afterRemoval;
  }

  return afterRemoval.map((ws) =>
    ws.id === TRASH_WORKSPACE_ID
      ? { ...ws, items: [...ws.items, trashedItem as SpeedDialItem] }
      : ws
  );
}

/**
 * Empty all items inside `ws-trash`.
 */
export function emptyTrashWorkspace(workspaces: Workspace[]): Workspace[] {
  return workspaces.map((ws) =>
    ws.id === TRASH_WORKSPACE_ID && ws.items.length > 0
      ? { ...ws, items: [] }
      : ws
  );
}

/**
 * Restore an item from `ws-trash` to the target workspace (defaults to the first non-trash workspace).
 */
export function restoreItemFromTrash(
  workspaces: Workspace[],
  itemId: string,
  targetWorkspaceId?: string
): Workspace[] {
  const trashWs = workspaces.find((ws) => ws.id === TRASH_WORKSPACE_ID);
  if (!trashWs) return workspaces;
  const itemToRestore = trashWs.items.find((item) => item.id === itemId);
  if (!itemToRestore) return workspaces;

  const fallbackTarget = workspaces.find((ws) => ws.id !== TRASH_WORKSPACE_ID);
  const resolvedTargetId =
    (targetWorkspaceId &&
    targetWorkspaceId !== TRASH_WORKSPACE_ID &&
    workspaces.some((ws) => ws.id === targetWorkspaceId)
      ? targetWorkspaceId
      : fallbackTarget?.id) ?? null;

  if (!resolvedTargetId) return workspaces;

  return workspaces.map((ws) => {
    if (ws.id === TRASH_WORKSPACE_ID) {
      return { ...ws, items: ws.items.filter((item) => item.id !== itemId) };
    }
    if (ws.id === resolvedTargetId) {
      return { ...ws, items: [...ws.items, itemToRestore] };
    }
    return ws;
  });
}

/**
 * Flatten all bookmarks in a list of SpeedDialItems (including inside folders) for Spotlight search.
 */
export function filterBookmarksByQuery(items: SpeedDialItem[], query: string): BookmarkTile[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const results: BookmarkTile[] = [];

  for (const item of items) {
    if (item.type === 'bookmark') {
      if (
        item.title.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q)
      ) {
        results.push(item);
      }
    } else if (item.type === 'folder') {
      for (const child of item.children) {
        if (
          child.title.toLowerCase().includes(q) ||
          child.url.toLowerCase().includes(q) ||
          item.title.toLowerCase().includes(q)
        ) {
          results.push(child);
        }
      }
    }
  }
  return results;
}

/**
 * Filter open browser tabs by search query.
 */
export function filterTabsByQuery(tabs: BrowserTabItem[], query: string): BrowserTabItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return tabs;
  return tabs.filter(
    (tab) =>
      tab.title.toLowerCase().includes(q) ||
      tab.url.toLowerCase().includes(q)
  );
}

/**
 * Map WMO Open-Meteo weather code and day/night flag to one of 8 Apple Weather visual scenes.
 */
export type WeatherVisualCategory =
  | 'clear-day'
  | 'clear-night'
  | 'partly-cloudy'
  | 'cloudy'
  | 'fog'
  | 'rain'
  | 'snow'
  | 'storm';

export function mapWmoCodeToCategory(
  code: number,
  isNight: boolean = false
): WeatherVisualCategory {
  if (code === 0 || code === 1) {
    return isNight ? 'clear-night' : 'clear-day';
  }
  if (code === 2) return 'partly-cloudy';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'storm';
  return isNight ? 'clear-night' : 'clear-day';
}

/**
 * Clamp floating desktop widget coordinates so the widget always stays within the viewport.
 */
export function clampWidgetPosition(
  x: number,
  y: number,
  widgetWidth: number,
  widgetHeight: number,
  viewportWidth: number,
  viewportHeight: number,
  padding: number = 12
): { x: number; y: number } {
  const maxX = Math.max(padding, viewportWidth - widgetWidth - padding);
  const maxY = Math.max(padding, viewportHeight - widgetHeight - padding);
  return {
    x: Math.min(Math.max(padding, x), maxX),
    y: Math.min(Math.max(padding, y), maxY),
  };
}

export function convertCelsius(celsius: number, unit: 'C' | 'F'): number {
  if (unit === 'F') {
    return Math.round((celsius * 9) / 5 + 32);
  }
  return Math.round(celsius);
}

/**
 * Convert ISO 3166-1 alpha-2 country code (e.g. 'RU', 'JP', 'GB') to flag emoji.
 */
export function countryCodeToFlag(countryCode?: string): string {
  if (!countryCode || countryCode.length !== 2) return '🌍';
  const upper = countryCode.toUpperCase();
  const codePoints = [
    0x1f1e6 + (upper.charCodeAt(0) - 65),
    0x1f1e6 + (upper.charCodeAt(1) - 65),
  ];
  if (
    upper.charCodeAt(0) < 65 ||
    upper.charCodeAt(0) > 90 ||
    upper.charCodeAt(1) < 65 ||
    upper.charCodeAt(1) > 90
  ) {
    return '🌍';
  }
  return String.fromCodePoint(...codePoints);
}

/**
 * Format a geocoding suggestion into "Город — Регион, Страна" without redundant repetition.
 */
export function formatGeocodingRegionCountry(
  city: string,
  admin1?: string,
  country?: string
): string {
  const parts: string[] = [];
  if (admin1 && admin1.trim() && admin1.trim().toLowerCase() !== city.trim().toLowerCase()) {
    parts.push(admin1.trim());
  }
  if (country && country.trim()) {
    parts.push(country.trim());
  }
  return parts.join(', ');
}

/**
 * Format coordinates concisely for geocoding suggestions.
 */
export function formatCoordinatesShort(lat: number, lon: number): string {
  const latStr = `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(lon).toFixed(2)}°${lon >= 0 ? 'E' : 'W'}`;
  return `${latStr}, ${lonStr}`;
}

/**
 * Pure safe mathematical expression evaluator for the macOS Calculator widget.
 */
export function evaluateCalculatorBinary(
  a: number,
  b: number,
  operator: string
): number {
  if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
  let raw: number;
  switch (operator) {
    case '+':
      raw = a + b;
      break;
    case '-':
      raw = a - b;
      break;
    case '×':
    case '*':
      raw = a * b;
      break;
    case '÷':
    case '/':
      if (b === 0) return NaN;
      raw = a / b;
      break;
    default:
      raw = b;
      break;
  }
  if (!Number.isFinite(raw)) return NaN;
  return Number(raw.toPrecision(12));
}

/**
 * Currency conversion given rates map relative to base currency.
 */
export function convertCurrencyAmount(
  amount: number,
  rate: number
): string {
  if (!Number.isFinite(amount) || !Number.isFinite(rate) || rate <= 0) return '0.00';
  const result = amount * rate;
  if (result < 0.01 && result > 0) {
    return result.toFixed(6);
  }
  if (result >= 1000) {
    return result.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  return result.toFixed(2);
}

/**
 * Resolve conversion rate from `baseCurrency` to `targetSymbol`, automatically
 * cross-converting when cached `payloadRates` are denominated in a different `payloadBase`.
 */
export function resolveCurrencyCrossRate(
  payloadBase: string,
  payloadRates: Readonly<Record<string, number>>,
  baseCurrency: string,
  targetSymbol: string
): number {
  if (targetSymbol === baseCurrency) return 1;
  const targetRate = payloadRates[targetSymbol];
  if (typeof targetRate !== 'number' || !Number.isFinite(targetRate) || targetRate <= 0) {
    return 0;
  }
  if (payloadBase === baseCurrency) {
    return targetRate;
  }
  const baseRateInPayload = payloadRates[baseCurrency];
  if (
    typeof baseRateInPayload !== 'number' ||
    !Number.isFinite(baseRateInPayload) ||
    baseRateInPayload <= 0
  ) {
    return 0;
  }
  return targetRate / baseRateInPayload;
}

/**
 * Normalize a browser tab URL for exact-page deduplication:
 * strips `#hash` and trailing slash while preserving path and query parameters.
 */
export function normalizeTabUrlForDedup(rawUrl: string): string {
  if (typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    parsed.hash = '';
    const normalizedPath =
      parsed.pathname === '/' ? '' : parsed.pathname.replace(/\/+$/, '');
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${normalizedPath}${parsed.search}`;
  } catch {
    return trimmed.replace(/#.*$/, '').replace(/\/+$/, '').toLowerCase();
  }
}

/**
 * Identify duplicate open browser tabs by normalized URL (keeping the active tab
 * in each duplicate group if present, otherwise the first occurrence).
 */
export function findDuplicateTabIds(tabs: ReadonlyArray<BrowserTabItem>): number[] {
  const groups = new Map<string, BrowserTabItem[]>();
  for (const tab of tabs) {
    const key = normalizeTabUrlForDedup(tab.url);
    if (!key) continue;
    const list = groups.get(key);
    if (list) {
      list.push(tab);
    } else {
      groups.set(key, [tab]);
    }
  }

  const duplicateIds: number[] = [];
  for (const group of groups.values()) {
    if (group.length <= 1) continue;
    const activeIndex = group.findIndex((t) => t.active === true);
    const keepIndex = activeIndex >= 0 ? activeIndex : 0;
    group.forEach((tab, idx) => {
      if (idx !== keepIndex && typeof tab.id === 'number') {
        duplicateIds.push(tab.id);
      }
    });
  }
  return duplicateIds;
}

/**
 * Check whether a bookmark with the same normalized URL already exists
 * anywhere inside the given workspace (top-level or inside folders).
 */
export function isUrlInWorkspace(url: string, workspace?: Workspace | null): boolean {
  if (!workspace) return false;
  const target = normalizeTabUrlForDedup(url);
  if (!target) return false;

  for (const item of workspace.items) {
    if (item.type === 'bookmark') {
      if (normalizeTabUrlForDedup(item.url) === target) return true;
    } else if (item.type === 'folder') {
      for (const child of item.children) {
        if (normalizeTabUrlForDedup(child.url) === target) return true;
      }
    }
  }
  return false;
}

/**
 * Immutably add a sanitized bookmark either into a specific folder or the root
 * of a target workspace inside `NexusAppState` (used by Popup quick-save).
 */
export function addBookmarkToAppState(
  state: NexusAppState,
  params: {
    title: string;
    url: string;
    workspaceId: string;
    folderId?: string;
    customIcon?: string;
  }
): NexusAppState | null {
  const safeUrl = sanitizeHttpUrl(params.url);
  if (!safeUrl) return null;

  const targetWs =
    state.workspaces.find((ws) => ws.id === params.workspaceId) ||
    state.workspaces.find((ws) => ws.id !== TRASH_WORKSPACE_ID);
  if (!targetWs || targetWs.id === TRASH_WORKSPACE_ID || targetWs.isProtected) {
    return null;
  }

  const newBookmark: BookmarkTile = {
    id: generateUniqueId('bm'),
    type: 'bookmark',
    title: params.title.trim() || safeUrl,
    url: safeUrl,
    customIcon: params.customIcon || undefined,
    iconMode: params.customIcon ? 'custom' : 'auto',
  };

  const folderId = params.folderId?.trim();
  const hasMatchingFolder = Boolean(
    folderId &&
      targetWs.items.some(
        (item) => item.type === 'folder' && item.id === folderId
      )
  );

  return {
    ...state,
    updatedAt: Date.now(),
    workspaces: state.workspaces.map((ws) => {
      if (ws.id !== targetWs.id) return ws;
      if (hasMatchingFolder && folderId) {
        return {
          ...ws,
          items: ws.items.map((item) =>
            item.type === 'folder' && item.id === folderId
              ? { ...item, children: [...item.children, newBookmark] }
              : item
          ),
        };
      }
      return {
        ...ws,
        items: [...ws.items, newBookmark],
      };
    }),
  };
}

/**
 * Reorder non-trash workspaces by moving `sourceId` to `targetId`'s position.
 * System Trash (`ws-trash`) cannot be dragged and always remains pinned at the end.
 */
export function reorderWorkspaces(
  workspaces: Workspace[],
  sourceId: string,
  targetId: string
): Workspace[] {
  if (
    !sourceId ||
    !targetId ||
    sourceId === targetId ||
    sourceId === TRASH_WORKSPACE_ID ||
    targetId === TRASH_WORKSPACE_ID
  ) {
    return workspaces;
  }
  const nonTrash = workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
  const trash = workspaces.filter((ws) => ws.id === TRASH_WORKSPACE_ID);
  const sourceIndex = nonTrash.findIndex((ws) => ws.id === sourceId);
  const targetIndex = nonTrash.findIndex((ws) => ws.id === targetId);
  if (sourceIndex === -1 || targetIndex === -1) {
    return workspaces;
  }
  const updated = [...nonTrash];
  const [moved] = updated.splice(sourceIndex, 1);
  updated.splice(targetIndex, 0, moved);
  return [...updated, ...trash];
}

/**
 * Apply an explicit ordered list of non-trash workspace IDs while preserving
 * any missing non-trash workspaces and keeping `ws-trash` pinned at the end.
 */
export function applyWorkspacesOrder(
  workspaces: Workspace[],
  orderedIds: ReadonlyArray<string>
): Workspace[] {
  const nonTrash = workspaces.filter((ws) => ws.id !== TRASH_WORKSPACE_ID);
  const trash = workspaces.filter((ws) => ws.id === TRASH_WORKSPACE_ID);
  if (nonTrash.length <= 1 || orderedIds.length === 0) return workspaces;

  const byId = new Map<string, Workspace>();
  for (const ws of nonTrash) {
    byId.set(ws.id, ws);
  }

  const nextNonTrash: Workspace[] = [];
  const used = new Set<string>();
  for (const id of orderedIds) {
    if (id === TRASH_WORKSPACE_ID) continue;
    const match = byId.get(id);
    if (match && !used.has(id)) {
      used.add(id);
      nextNonTrash.push(match);
    }
  }

  for (const ws of nonTrash) {
    if (!used.has(ws.id)) {
      nextNonTrash.push(ws);
    }
  }

  const reordered = [...nextNonTrash, ...trash];
  const unchanged =
    reordered.length === workspaces.length &&
    reordered.every((ws, idx) => ws.id === workspaces[idx]?.id);
  return unchanged ? workspaces : reordered;
}

