import { safeJsonParse, sanitizeAppStateObject } from '../platform/storage';
import { isWorkspaceLocked, sanitizeHttpUrl } from '../state/domain';
import { generateUniqueId } from '../utils/id';
import {
  BookmarkTile,
  FolderTile,
  NexusAppState,
  SpeedDialItem,
  Workspace,
} from '../state/types';

export const MAX_IMPORT_DEPTH = 10;

export type ImportSourceFormat =
  | 'chrome-bookmarks'
  | 'netscape-html'
  | 'speed-dial-2'
  | 'fvd-speed-dial'
  | 'group-speed-dial'
  | 'toby-json'
  | 'nexus-backup';

export type ImportPlacementMode = 'workspaces' | 'folders-in-current';
export type ImportMergeStrategy = 'append' | 'replace';

export interface ImportedBookmarkNode {
  id: string;
  title: string;
  url: string;
}

export interface ImportedFolderNode {
  id: string;
  title: string;
  isSpeedDialRoot?: boolean;
  bookmarks: ImportedBookmarkNode[];
  children: ImportedFolderNode[];
  totalBookmarkCount: number;
}

export interface ParsedImportBundle {
  format: ImportSourceFormat;
  folders: ImportedFolderNode[];
  nexusState?: NexusAppState;
  skippedUnsafeUrls: number;
}

export interface ImportApplyOptions {
  selectedFolderIds: ReadonlySet<string>;
  placementMode: ImportPlacementMode;
  mergeStrategy: ImportMergeStrategy;
  skipDuplicates: boolean;
}

export interface ImportPreviewStats {
  workspacesCount: number;
  foldersCount: number;
  bookmarksCount: number;
  duplicatesSkippedCount: number;
  unsafeUrlsSkippedCount: number;
}

export interface ChromeBookmarkTreeNode {
  id: string;
  parentId?: string;
  index?: number;
  url?: string;
  title: string;
  children?: ChromeBookmarkTreeNode[];
  speeddial?: boolean;
}

export type BrowserBookmarksReadResult =
  | { status: 'ok'; bundle: ParsedImportBundle }
  | { status: 'permission_denied' }
  | { status: 'unsupported_env' }
  | { status: 'error'; message: string };

interface ChromePermissionsApi {
  request: (
    permissions: { permissions: string[] },
    callback: (granted: boolean) => void
  ) => void;
}

interface ChromeBookmarksApi {
  getTree: (callback: (results: ChromeBookmarkTreeNode[]) => void) => void;
}

function getChromeExtensionApis(): {
  permissions: ChromePermissionsApi | null;
  bookmarks: ChromeBookmarksApi | null;
} {
  const g = globalThis as unknown as {
    chrome?: {
      permissions?: ChromePermissionsApi;
      bookmarks?: ChromeBookmarksApi;
    };
  };
  return {
    permissions:
      g.chrome?.permissions && typeof g.chrome.permissions.request === 'function'
        ? g.chrome.permissions
        : null,
    bookmarks:
      g.chrome?.bookmarks && typeof g.chrome.bookmarks.getTree === 'function'
        ? g.chrome.bookmarks
        : null,
  };
}

export function hasChromeBookmarksRuntime(): boolean {
  const apis = getChromeExtensionApis();
  return apis.permissions !== null || apis.bookmarks !== null;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

function createIdFactory(prefix: string): () => string {
  return () => generateUniqueId(prefix);
}

export function isSpeedDialFolderName(title: string): boolean {
  const lower = title.trim().toLowerCase();
  return (
    lower === 'speed dial' ||
    lower === 'vivaldi speed dial' ||
    lower === 'экспресс-панель' ||
    lower === 'быстрый набор' ||
    lower.includes('speed dial') ||
    lower.includes('экспресс-панель')
  );
}

/**
 * Normalize URL for duplicate detection (ignores trailing slash & case in host/scheme).
 */
export function normalizeUrlForDedup(rawUrl: string): string {
  const safe = sanitizeHttpUrl(rawUrl);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const pathname = parsed.pathname.replace(/\/+$/, '') || '';
    return `${parsed.protocol}//${parsed.hostname.toLowerCase()}${
      parsed.port ? `:${parsed.port}` : ''
    }${pathname}${parsed.search}`.toLowerCase();
  } catch {
    return safe.toLowerCase();
  }
}

function recalculateFolderTotals(folder: ImportedFolderNode): number {
  let total = folder.bookmarks.length;
  for (const child of folder.children) {
    total += recalculateFolderTotals(child);
  }
  folder.totalBookmarkCount = total;
  return total;
}

function pruneEmptyFolders(folders: ImportedFolderNode[]): ImportedFolderNode[] {
  const result: ImportedFolderNode[] = [];
  for (const folder of folders) {
    const prunedChildren = pruneEmptyFolders(folder.children);
    const nextFolder: ImportedFolderNode = {
      ...folder,
      children: prunedChildren,
      totalBookmarkCount: 0,
    };
    recalculateFolderTotals(nextFolder);
    if (nextFolder.totalBookmarkCount > 0) {
      result.push(nextFolder);
    }
  }
  return result;
}

function titleFromUrlFallback(safeUrl: string): string {
  try {
    return new URL(safeUrl).hostname.replace(/^www\./, '') || safeUrl;
  } catch {
    return safeUrl;
  }
}

/**
 * Recursively convert Chrome/Vivaldi/Edge/Yandex `chrome.bookmarks.getTree()` nodes
 * into `ParsedImportBundle`, automatically highlighting Speed Dial folders.
 */
export function parseChromeBookmarkTree(
  nodes: ReadonlyArray<ChromeBookmarkTreeNode>
): ParsedImportBundle {
  const nextBmId = createIdFactory('imp-bm');
  const nextFolderId = createIdFactory('imp-fld');
  let skippedUnsafeUrls = 0;

  function convertNode(
    node: ChromeBookmarkTreeNode,
    depth: number = 0
  ): ImportedFolderNode | null {
    if (typeof node.url === 'string') {
      return null;
    }
    const bookmarks: ImportedBookmarkNode[] = [];
    const children: ImportedFolderNode[] = [];

    for (const child of node.children ?? []) {
      if (typeof child.url === 'string') {
        const safeUrl = sanitizeHttpUrl(child.url);
        if (!safeUrl) {
          if (child.url.trim().length > 0) {
            skippedUnsafeUrls += 1;
          }
          continue;
        }
        bookmarks.push({
          id: nextBmId(),
          title: (child.title || '').trim() || titleFromUrlFallback(safeUrl),
          url: safeUrl,
        });
      } else if (depth < MAX_IMPORT_DEPTH) {
        const subFolder = convertNode(child, depth + 1);
        if (subFolder) {
          children.push(subFolder);
        }
      }
    }

    const title = (node.title || '').trim() || 'Закладки';
    const folder: ImportedFolderNode = {
      id: nextFolderId(),
      title,
      isSpeedDialRoot: Boolean(node.speeddial) || isSpeedDialFolderName(title),
      bookmarks,
      children,
      totalBookmarkCount: 0,
    };
    recalculateFolderTotals(folder);
    return folder;
  }

  const rootFolders: ImportedFolderNode[] = [];
  for (const rootNode of nodes) {
    // Standard MV3 bookmarks tree has an unnamed root node id === '0'
    if (
      (rootNode.id === '0' || rootNode.title.trim() === '') &&
      Array.isArray(rootNode.children)
    ) {
      const looseBookmarks: ImportedBookmarkNode[] = [];
      for (const topChild of rootNode.children) {
        if (typeof topChild.url === 'string') {
          const safeUrl = sanitizeHttpUrl(topChild.url);
          if (safeUrl) {
            looseBookmarks.push({
              id: nextBmId(),
              title: (topChild.title || '').trim() || titleFromUrlFallback(safeUrl),
              url: safeUrl,
            });
          } else if (topChild.url.trim().length > 0) {
            skippedUnsafeUrls += 1;
          }
        } else {
          const folder = convertNode(topChild);
          if (folder) rootFolders.push(folder);
        }
      }
      if (looseBookmarks.length > 0) {
        const looseFolder: ImportedFolderNode = {
          id: nextFolderId(),
          title: 'Закладки браузера',
          bookmarks: looseBookmarks,
          children: [],
          totalBookmarkCount: looseBookmarks.length,
        };
        rootFolders.push(looseFolder);
      }
    } else {
      const folder = convertNode(rootNode);
      if (folder) rootFolders.push(folder);
    }
  }

  return {
    format: 'chrome-bookmarks',
    folders: pruneEmptyFolders(rootFolders),
    skippedUnsafeUrls,
  };
}

/**
 * Request optional `bookmarks` permission on-demand and fetch the live browser bookmark tree.
 */
export async function requestAndReadBrowserBookmarks(): Promise<BrowserBookmarksReadResult> {
  const { permissions, bookmarks } = getChromeExtensionApis();

  if (!permissions && !bookmarks) {
    return { status: 'unsupported_env' };
  }

  if (permissions) {
    const granted = await new Promise<boolean>((resolve) => {
      try {
        permissions.request({ permissions: ['bookmarks'] }, (ok) => {
          resolve(Boolean(ok));
        });
      } catch {
        resolve(false);
      }
    });

    if (!granted) {
      return { status: 'permission_denied' };
    }
  }

  const refreshedApis = getChromeExtensionApis();
  if (!refreshedApis.bookmarks) {
    return { status: 'unsupported_env' };
  }

  return new Promise<BrowserBookmarksReadResult>((resolve) => {
    try {
      refreshedApis.bookmarks!.getTree((tree) => {
        const bundle = parseChromeBookmarkTree(Array.isArray(tree) ? tree : []);
        resolve({ status: 'ok', bundle });
      });
    } catch (err) {
      resolve({
        status: 'error',
        message: err instanceof Error ? err.message : 'Failed to read bookmarks',
      });
    }
  });
}

/**
 * Parse Netscape Bookmark HTML (`bookmarks.html` exported from Vivaldi, Chrome, Edge, Firefox, Opera)
 * strictly via `new DOMParser().parseFromString(content, 'text/html')` without any `innerHTML` injection.
 */
export function parseNetscapeBookmarksHtml(
  htmlContent: string
): ParsedImportBundle {
  if (typeof DOMParser === 'undefined') {
    throw new Error('DOMParser is unavailable in this environment');
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(htmlContent, 'text/html');
  const nextBmId = createIdFactory('html-bm');
  const nextFolderId = createIdFactory('html-fld');
  let skippedUnsafeUrls = 0;

  const rootFolder: ImportedFolderNode = {
    id: 'html-root',
    title: 'Импорт из HTML',
    bookmarks: [],
    children: [],
    totalBookmarkCount: 0,
  };

  function pushBookmarkTo(target: ImportedFolderNode, anchor: Element): void {
    const rawHref = anchor.getAttribute('href') ?? '';
    const safeUrl = sanitizeHttpUrl(rawHref);
    if (!safeUrl) {
      if (rawHref.trim().length > 0) {
        skippedUnsafeUrls += 1;
      }
      return;
    }
    const title = (anchor.textContent ?? '').trim() || titleFromUrlFallback(safeUrl);
    target.bookmarks.push({
      id: nextBmId(),
      title,
      url: safeUrl,
    });
  }

  function walkListContainer(
    container: Element,
    targetFolder: ImportedFolderNode,
    depth: number = 0
  ): void {
    let pendingFolderTitle: string | null = null;
    let pendingIsSpeedDial = false;

    const children = Array.from(container.children);
    for (const child of children) {
      const tag = child.tagName.toUpperCase();

      if (tag === 'DL') {
        if (depth >= MAX_IMPORT_DEPTH) {
          continue;
        }
        const folderTitle = pendingFolderTitle || 'Папка закладок';
        const subFolder: ImportedFolderNode = {
          id: nextFolderId(),
          title: folderTitle,
          isSpeedDialRoot: pendingIsSpeedDial || isSpeedDialFolderName(folderTitle),
          bookmarks: [],
          children: [],
          totalBookmarkCount: 0,
        };
        pendingFolderTitle = null;
        pendingIsSpeedDial = false;
        walkListContainer(child, subFolder, depth + 1);
        targetFolder.children.push(subFolder);
      } else if (tag === 'H3') {
        pendingFolderTitle = (child.textContent ?? '').trim() || 'Папка закладок';
        pendingIsSpeedDial =
          isSpeedDialFolderName(pendingFolderTitle) ||
          child.hasAttribute('speeddial');
      } else if (tag === 'A') {
        pushBookmarkTo(targetFolder, child);
      } else if (tag === 'DT' || tag === 'P' || tag === 'DD') {
        // HTML5 parser may nest H3 + DL or A inside DT/P
        const nestedElements = Array.from(child.children);
        const directH3 = nestedElements.find((el) => el.tagName.toUpperCase() === 'H3');
        const directA = nestedElements.find((el) => el.tagName.toUpperCase() === 'A');
        const directDl = nestedElements.find((el) => el.tagName.toUpperCase() === 'DL');

        if (directH3) {
          const title = (directH3.textContent ?? '').trim() || 'Папка закладок';
          const isSd =
            isSpeedDialFolderName(title) || directH3.hasAttribute('speeddial');
          if (directDl && depth < MAX_IMPORT_DEPTH) {
            const subFolder: ImportedFolderNode = {
              id: nextFolderId(),
              title,
              isSpeedDialRoot: isSd,
              bookmarks: [],
              children: [],
              totalBookmarkCount: 0,
            };
            walkListContainer(directDl, subFolder, depth + 1);
            targetFolder.children.push(subFolder);
            pendingFolderTitle = null;
            pendingIsSpeedDial = false;
          } else {
            pendingFolderTitle = title;
            pendingIsSpeedDial = isSd;
          }
        } else if (directA && !directDl) {
          pushBookmarkTo(targetFolder, directA);
        } else if (nestedElements.length > 0 && depth < MAX_IMPORT_DEPTH) {
          // Handle wrapper <p> or nested <dt> structures within bounded depth
          walkListContainer(child, targetFolder, depth + 1);
        }
      }
    }
  }

  const topDls = Array.from(doc.body.children).filter(
    (el) => el.tagName.toUpperCase() === 'DL'
  );

  if (topDls.length > 0) {
    for (const dl of topDls) {
      walkListContainer(dl, rootFolder);
    }
  } else {
    walkListContainer(doc.body, rootFolder);
  }

  // If root only has folders and no loose bookmarks, promote those folders directly
  let topFolders: ImportedFolderNode[];
  if (rootFolder.bookmarks.length === 0 && rootFolder.children.length > 0) {
    topFolders = rootFolder.children;
  } else {
    topFolders = [rootFolder];
  }

  return {
    format: 'netscape-html',
    folders: pruneEmptyFolders(topFolders),
    skippedUnsafeUrls,
  };
}

function readStringField(
  obj: Record<string, unknown>,
  keys: ReadonlyArray<string>
): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
  }
  return '';
}

function readIdField(
  obj: Record<string, unknown>,
  keys: ReadonlyArray<string>
): string {
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim().length > 0) {
      return val.trim();
    }
    if (typeof val === 'number' && Number.isFinite(val)) {
      return String(val);
    }
  }
  return '';
}

function extractFlatGroupsAndDials(
  rawGroups: unknown[],
  rawDials: unknown[],
  defaultGroupName: string
): { folders: ImportedFolderNode[]; skippedUnsafeUrls: number } {
  const nextBmId = createIdFactory('json-bm');
  const nextFolderId = createIdFactory('json-fld');
  let skippedUnsafeUrls = 0;

  const groupMap = new Map<string, ImportedFolderNode>();
  const orderedFolders: ImportedFolderNode[] = [];

  for (const gRaw of rawGroups) {
    if (!isPlainRecord(gRaw)) continue;
    const rawId = readIdField(gRaw, ['id', 'rowid', 'group_id', 'groupId', 'pageId']);
    const title =
      readStringField(gRaw, ['title', 'name', 'label']) || defaultGroupName;
    const folder: ImportedFolderNode = {
      id: nextFolderId(),
      title,
      isSpeedDialRoot: isSpeedDialFolderName(title),
      bookmarks: [],
      children: [],
      totalBookmarkCount: 0,
    };
    if (rawId && !groupMap.has(rawId)) {
      groupMap.set(rawId, folder);
    }
    orderedFolders.push(folder);

    // Some exports (e.g. Group Speed Dial) nest dials/items directly inside group object
    const nestedItems = Array.isArray(gRaw.dials)
      ? gRaw.dials
      : Array.isArray(gRaw.items)
        ? gRaw.items
        : Array.isArray(gRaw.bookmarks)
          ? gRaw.bookmarks
          : null;
    if (nestedItems) {
      for (const itemRaw of nestedItems) {
        if (!isPlainRecord(itemRaw)) continue;
        const rawUrl = readStringField(itemRaw, ['url', 'href', 'link']);
        const safeUrl = sanitizeHttpUrl(rawUrl);
        if (!safeUrl) {
          if (rawUrl) skippedUnsafeUrls += 1;
          continue;
        }
        const itemTitle =
          readStringField(itemRaw, ['customTitle', 'title', 'name', 'label']) ||
          titleFromUrlFallback(safeUrl);
        folder.bookmarks.push({
          id: nextBmId(),
          title: itemTitle,
          url: safeUrl,
        });
      }
    }
  }

  let ungroupedFolder: ImportedFolderNode | null = null;
  const getFallbackFolder = (): ImportedFolderNode => {
    if (orderedFolders.length === 1 && groupMap.size === 0) {
      return orderedFolders[0];
    }
    if (!ungroupedFolder) {
      ungroupedFolder = {
        id: nextFolderId(),
        title: defaultGroupName,
        isSpeedDialRoot: true,
        bookmarks: [],
        children: [],
        totalBookmarkCount: 0,
      };
      orderedFolders.push(ungroupedFolder);
    }
    return ungroupedFolder;
  };

  for (const dRaw of rawDials) {
    if (!isPlainRecord(dRaw)) continue;
    const rawUrl = readStringField(dRaw, ['url', 'href', 'link']);
    const safeUrl = sanitizeHttpUrl(rawUrl);
    if (!safeUrl) {
      if (rawUrl) skippedUnsafeUrls += 1;
      continue;
    }
    const dialTitle =
      readStringField(dRaw, ['customTitle', 'title', 'name', 'label']) ||
      titleFromUrlFallback(safeUrl);
    const grpKey = readIdField(dRaw, [
      'idgroup',
      'id_group',
      'group_id',
      'groupId',
      'pageId',
      'parentId',
    ]);
    const targetFolder =
      (grpKey && groupMap.get(grpKey)) || getFallbackFolder();
    targetFolder.bookmarks.push({
      id: nextBmId(),
      title: dialTitle,
      url: safeUrl,
    });
  }

  return {
    folders: pruneEmptyFolders(orderedFolders),
    skippedUnsafeUrls,
  };
}

function buildFoldersFromNexusWorkspaces(
  workspaces: ReadonlyArray<Workspace>
): ImportedFolderNode[] {
  return workspaces.map((ws) => {
    const directBookmarks: ImportedBookmarkNode[] = [];
    const childFolders: ImportedFolderNode[] = [];

    for (const item of ws.items) {
      if (item.type === 'bookmark') {
        directBookmarks.push({
          id: item.id,
          title: item.title,
          url: item.url,
        });
      } else {
        childFolders.push({
          id: item.id,
          title: item.title,
          bookmarks: item.children.map((c) => ({
            id: c.id,
            title: c.title,
            url: c.url,
          })),
          children: [],
          totalBookmarkCount: item.children.length,
        });
      }
    }

    const wsNode: ImportedFolderNode = {
      id: ws.id,
      title: ws.name,
      bookmarks: directBookmarks,
      children: childFolders,
      totalBookmarkCount: 0,
    };
    recalculateFolderTotals(wsNode);
    return wsNode;
  });
}

function parseGenericBookmarkTreeArray(
  items: unknown[],
  defaultTitle: string
): { folders: ImportedFolderNode[]; skippedUnsafeUrls: number } {
  const nextBmId = createIdFactory('gen-bm');
  const nextFolderId = createIdFactory('gen-fld');
  let skippedUnsafeUrls = 0;

  function convertArray(
    arr: unknown[],
    folderTitle: string,
    depth: number = 0
  ): ImportedFolderNode {
    const folder: ImportedFolderNode = {
      id: nextFolderId(),
      title: folderTitle,
      bookmarks: [],
      children: [],
      totalBookmarkCount: 0,
    };

    for (const entry of arr) {
      if (!isPlainRecord(entry)) continue;
      const childrenArr = Array.isArray(entry.children)
        ? entry.children
        : Array.isArray(entry.items)
          ? entry.items
          : Array.isArray(entry.dials)
            ? entry.dials
            : null;
      if (childrenArr) {
        if (depth < MAX_IMPORT_DEPTH) {
          const subTitle =
            readStringField(entry, ['title', 'name', 'label']) || 'Папка';
          folder.children.push(convertArray(childrenArr, subTitle, depth + 1));
        }
        continue;
      }
      const rawUrl = readStringField(entry, ['url', 'href', 'link']);
      const safeUrl = sanitizeHttpUrl(rawUrl);
      if (!safeUrl) {
        if (rawUrl) skippedUnsafeUrls += 1;
        continue;
      }
      folder.bookmarks.push({
        id: nextBmId(),
        title:
          readStringField(entry, ['customTitle', 'title', 'name', 'label']) ||
          titleFromUrlFallback(safeUrl),
        url: safeUrl,
      });
    }

    recalculateFolderTotals(folder);
    return folder;
  }

  const root = convertArray(items, defaultTitle);
  const topFolders =
    root.bookmarks.length === 0 && root.children.length > 0
      ? root.children
      : [root];

  return {
    folders: pruneEmptyFolders(topFolders),
    skippedUnsafeUrls,
  };
}

/**
 * Auto-detect and parse any supported JSON export:
 * - Nexus Tab full backup
 * - Speed Dial 2
 * - FVD Speed Dial
 * - Group Speed Dial
 * - Toby JSON
 */
export function parseJsonImportBundle(jsonContent: string): ParsedImportBundle | null {
  let parsed: unknown;
  try {
    parsed = safeJsonParse(jsonContent);
  } catch {
    return null;
  }

  if (Array.isArray(parsed)) {
    const generic = parseGenericBookmarkTreeArray(parsed, 'Импорт закладок');
    if (generic.folders.length === 0 && generic.skippedUnsafeUrls === 0) {
      return null;
    }
    return {
      format: 'group-speed-dial',
      folders: generic.folders,
      skippedUnsafeUrls: generic.skippedUnsafeUrls,
    };
  }

  if (!isPlainRecord(parsed)) {
    return null;
  }

  // 1. Full Nexus Tab backup
  if (
    Array.isArray(parsed.workspaces) &&
    ('settings' in parsed || 'messengerDock' in parsed || 'widgets' in parsed)
  ) {
    const sanitized = sanitizeAppStateObject(parsed);
    if (!sanitized) return null;
    let skippedUnsafeUrls = 0;
    for (const wsRaw of parsed.workspaces) {
      if (!isPlainRecord(wsRaw) || !Array.isArray(wsRaw.items)) continue;
      for (const itemRaw of wsRaw.items) {
        if (!isPlainRecord(itemRaw)) continue;
        if (itemRaw.type === 'bookmark' && typeof itemRaw.url === 'string') {
          if (itemRaw.url.trim().length > 0 && !sanitizeHttpUrl(itemRaw.url)) {
            skippedUnsafeUrls += 1;
          }
        } else if (itemRaw.type === 'folder' && Array.isArray(itemRaw.children)) {
          for (const childRaw of itemRaw.children) {
            if (isPlainRecord(childRaw) && typeof childRaw.url === 'string') {
              if (childRaw.url.trim().length > 0 && !sanitizeHttpUrl(childRaw.url)) {
                skippedUnsafeUrls += 1;
              }
            }
          }
        }
      }
    }
    return {
      format: 'nexus-backup',
      folders: buildFoldersFromNexusWorkspaces(sanitized.workspaces),
      nexusState: sanitized,
      skippedUnsafeUrls,
    };
  }

  // 2. Toby JSON ({ lists: [{ title, cards: [{ title, customTitle, url }] }] })
  if (Array.isArray(parsed.lists)) {
    const nextBmId = createIdFactory('toby-bm');
    const nextFolderId = createIdFactory('toby-fld');
    let skippedUnsafeUrls = 0;
    const folders: ImportedFolderNode[] = [];

    for (const listRaw of parsed.lists) {
      if (!isPlainRecord(listRaw)) continue;
      const cards = Array.isArray(listRaw.cards)
        ? listRaw.cards
        : Array.isArray(listRaw.bookmarks)
          ? listRaw.bookmarks
          : [];
      const bookmarks: ImportedBookmarkNode[] = [];
      for (const card of cards) {
        if (!isPlainRecord(card)) continue;
        const rawUrl = readStringField(card, ['url', 'href']);
        const safeUrl = sanitizeHttpUrl(rawUrl);
        if (!safeUrl) {
          if (rawUrl) skippedUnsafeUrls += 1;
          continue;
        }
        bookmarks.push({
          id: nextBmId(),
          title:
            readStringField(card, ['customTitle', 'title', 'name']) ||
            titleFromUrlFallback(safeUrl),
          url: safeUrl,
        });
      }
      const title = readStringField(listRaw, ['title', 'name']) || 'Toby List';
      folders.push({
        id: nextFolderId(),
        title,
        bookmarks,
        children: [],
        totalBookmarkCount: bookmarks.length,
      });
    }

    return {
      format: 'toby-json',
      folders: pruneEmptyFolders(folders),
      skippedUnsafeUrls,
    };
  }

  // 3. FVD Speed Dial wrapped in { db: { groups, dials } }
  if (isPlainRecord(parsed.db)) {
    const dbGroups = Array.isArray(parsed.db.groups) ? parsed.db.groups : [];
    const dbDials = Array.isArray(parsed.db.dials) ? parsed.db.dials : [];
    const extracted = extractFlatGroupsAndDials(dbGroups, dbDials, 'FVD Speed Dial');
    return {
      format: 'fvd-speed-dial',
      folders: extracted.folders,
      skippedUnsafeUrls: extracted.skippedUnsafeUrls,
    };
  }

  // 4. Speed Dial 2 ({ groups, dials } or { groups, bookmarks })
  const hasSd2Keys =
    Array.isArray(parsed.dials) ||
    Array.isArray(parsed.bookmarks) ||
    Array.isArray(parsed.groups) ||
    isPlainRecord(parsed.groups) ||
    Array.isArray(parsed.pages);

  if (hasSd2Keys) {
    let rawGroups: unknown[] = [];
    if (Array.isArray(parsed.groups)) {
      rawGroups = parsed.groups;
    } else if (Array.isArray(parsed.pages)) {
      rawGroups = parsed.pages;
    } else if (isPlainRecord(parsed.groups)) {
      rawGroups = Object.entries(parsed.groups).map(([k, v]) =>
        isPlainRecord(v) ? { id: k, ...v } : { id: k, title: String(v) }
      );
    }

    const rawDials: unknown[] = Array.isArray(parsed.dials)
      ? parsed.dials
      : Array.isArray(parsed.bookmarks)
        ? parsed.bookmarks
        : [];

    const hasSd2Marker =
      rawDials.some(
        (d) => isPlainRecord(d) && ('idgroup' in d || 'id_group' in d)
      ) ||
      ('settings' in parsed && (Array.isArray(parsed.dials) || Array.isArray(parsed.bookmarks)));

    const hasFvdMarker =
      rawGroups.some((g) => isPlainRecord(g) && 'rowid' in g) ||
      rawDials.some((d) => isPlainRecord(d) && 'group_id' in d && 'thumb' in d);

    const detectedFormat: ImportSourceFormat = hasSd2Marker
      ? 'speed-dial-2'
      : hasFvdMarker
        ? 'fvd-speed-dial'
        : 'group-speed-dial';

    const extracted = extractFlatGroupsAndDials(
      rawGroups,
      rawDials,
      detectedFormat === 'speed-dial-2' ? 'Speed Dial 2' : 'Speed Dial'
    );

    if (extracted.folders.length === 0 && extracted.skippedUnsafeUrls === 0) {
      return null;
    }

    return {
      format: detectedFormat,
      folders: extracted.folders,
      skippedUnsafeUrls: extracted.skippedUnsafeUrls,
    };
  }

  // 5. Generic object with `bookmarks` / `roots` / `children`
  if (isPlainRecord(parsed.roots)) {
    const rootsArr = Object.values(parsed.roots);
    const generic = parseGenericBookmarkTreeArray(rootsArr, 'Закладки');
    return {
      format: 'chrome-bookmarks',
      folders: generic.folders,
      skippedUnsafeUrls: generic.skippedUnsafeUrls,
    };
  }

  return null;
}

/**
 * Automatically detect `.html` (Netscape Bookmarks) vs `.json` (Speed Dial 2, FVD, Group Speed Dial, Toby, Nexus Tab)
 * without requiring manual format selection from the user.
 */
const MAX_IMPORT_CONTENT_CHARS = 10 * 1024 * 1024; // 10 MB safety cap

export function parseImportFileContent(
  content: string,
  fileName?: string
): ParsedImportBundle | null {
  if (typeof content !== 'string' || content.length > MAX_IMPORT_CONTENT_CHARS) {
    return null;
  }
  const trimmed = content.trim();
  if (!trimmed) return null;

  const lowerName = (fileName ?? '').toLowerCase();
  const looksLikeHtml =
    lowerName.endsWith('.html') ||
    lowerName.endsWith('.htm') ||
    trimmed.startsWith('<') ||
    /<!doctype\s+netscape-bookmark-file/i.test(trimmed) ||
    /<dl>/i.test(trimmed);

  if (looksLikeHtml && !trimmed.startsWith('{') && !trimmed.startsWith('[')) {
    const htmlBundle = parseNetscapeBookmarksHtml(trimmed);
    if (htmlBundle.folders.length === 0 && htmlBundle.skippedUnsafeUrls === 0) {
      return null;
    }
    return htmlBundle;
  }

  return parseJsonImportBundle(trimmed);
}

/**
 * Collect all folder IDs in a tree (useful for "select all" / default selection).
 */
export function collectAllFolderIds(folders: ReadonlyArray<ImportedFolderNode>): string[] {
  const ids: string[] = [];
  for (const folder of folders) {
    ids.push(folder.id);
    if (folder.children.length > 0) {
      ids.push(...collectAllFolderIds(folder.children));
    }
  }
  return ids;
}

/**
 * Filter folder tree by selected folder IDs.
 * If a parent folder is unselected, selected descendants are still promoted cleanly.
 */
function extractSelectedFolderSubtrees(
  folders: ReadonlyArray<ImportedFolderNode>,
  selectedFolderIds: ReadonlySet<string>
): ImportedFolderNode[] {
  const result: ImportedFolderNode[] = [];
  for (const folder of folders) {
    if (selectedFolderIds.has(folder.id)) {
      const selectedChildren = extractSelectedFolderSubtrees(
        folder.children,
        selectedFolderIds
      );
      const copy: ImportedFolderNode = {
        ...folder,
        children: selectedChildren,
        totalBookmarkCount: 0,
      };
      recalculateFolderTotals(copy);
      result.push(copy);
    } else if (folder.children.length > 0) {
      result.push(...extractSelectedFolderSubtrees(folder.children, selectedFolderIds));
    }
  }
  return result;
}

function collectExistingUrlSet(state: NexusAppState): Set<string> {
  const urls = new Set<string>();
  for (const ws of state.workspaces) {
    for (const item of ws.items) {
      if (item.type === 'bookmark') {
        const key = normalizeUrlForDedup(item.url);
        if (key) urls.add(key);
      } else {
        for (const child of item.children) {
          const key = normalizeUrlForDedup(child.url);
          if (key) urls.add(key);
        }
      }
    }
  }
  return urls;
}

function flattenDescendantBookmarks(
  folder: ImportedFolderNode
): ImportedBookmarkNode[] {
  const all: ImportedBookmarkNode[] = [...folder.bookmarks];
  for (const child of folder.children) {
    all.push(...flattenDescendantBookmarks(child));
  }
  return all;
}

function buildWorkspaceItemsFromFolder(
  folder: ImportedFolderNode,
  seenUrls: Set<string>,
  skipDuplicates: boolean,
  nextId: () => string
): {
  items: SpeedDialItem[];
  bookmarksAdded: number;
  foldersAdded: number;
  duplicatesSkipped: number;
} {
  const items: SpeedDialItem[] = [];
  let bookmarksAdded = 0;
  let foldersAdded = 0;
  let duplicatesSkipped = 0;

  for (const bm of folder.bookmarks) {
    const safeUrl = sanitizeHttpUrl(bm.url);
    if (!safeUrl) continue;
    const dedupKey = normalizeUrlForDedup(safeUrl);
    if (skipDuplicates && seenUrls.has(dedupKey)) {
      duplicatesSkipped += 1;
      continue;
    }
    seenUrls.add(dedupKey);
    items.push({
      id: nextId(),
      type: 'bookmark',
      title: bm.title.slice(0, 120),
      url: safeUrl,
      iconMode: 'auto',
    });
    bookmarksAdded += 1;
  }

  for (const childFolder of folder.children) {
    const flattened = flattenDescendantBookmarks(childFolder);
    const folderBookmarks: BookmarkTile[] = [];
    for (const bm of flattened) {
      const safeUrl = sanitizeHttpUrl(bm.url);
      if (!safeUrl) continue;
      const dedupKey = normalizeUrlForDedup(safeUrl);
      if (skipDuplicates && seenUrls.has(dedupKey)) {
        duplicatesSkipped += 1;
        continue;
      }
      seenUrls.add(dedupKey);
      folderBookmarks.push({
        id: nextId(),
        type: 'bookmark',
        title: bm.title.slice(0, 120),
        url: safeUrl,
        iconMode: 'auto',
      });
      bookmarksAdded += 1;
    }
    if (folderBookmarks.length > 0) {
      const fTile: FolderTile = {
        id: nextId(),
        type: 'folder',
        title: childFolder.title.slice(0, 80),
        children: folderBookmarks,
      };
      items.push(fTile);
      foldersAdded += 1;
    }
  }

  return { items, bookmarksAdded, foldersAdded, duplicatesSkipped };
}

/**
 * Compute exact preview numbers & apply imported folders/backups to `NexusAppState`
 * deterministically with deduplication and strict URL security filtering.
 */
export function applyImportBundleToState(
  bundle: ParsedImportBundle,
  currentState: NexusAppState,
  options: ImportApplyOptions
): { nextState: NexusAppState; stats: ImportPreviewStats } {
  // Full Nexus Tab backup in replace mode restores everything atomically
  if (
    bundle.format === 'nexus-backup' &&
    bundle.nexusState &&
    options.mergeStrategy === 'replace'
  ) {
    const restored = bundle.nexusState;
    let totalBookmarks = 0;
    let totalFolders = 0;
    for (const ws of restored.workspaces) {
      for (const item of ws.items) {
        if (item.type === 'bookmark') {
          totalBookmarks += 1;
        } else {
          totalFolders += 1;
          totalBookmarks += item.children.length;
        }
      }
    }
    return {
      nextState: {
        ...restored,
        updatedAt: Date.now(),
      },
      stats: {
        workspacesCount: restored.workspaces.length,
        foldersCount: totalFolders,
        bookmarksCount: totalBookmarks,
        duplicatesSkippedCount: 0,
        unsafeUrlsSkippedCount: bundle.skippedUnsafeUrls,
      },
    };
  }

  const selectedRoots = extractSelectedFolderSubtrees(
    bundle.folders,
    options.selectedFolderIds
  );

  const seenUrls =
    options.mergeStrategy === 'append'
      ? collectExistingUrlSet(currentState)
      : new Set<string>();

  const nextId = createIdFactory('imp');
  let workspacesCount = 0;
  let foldersCount = 0;
  let bookmarksCount = 0;
  let duplicatesSkippedCount = 0;

  if (options.placementMode === 'workspaces') {
    const newWorkspaces: Workspace[] = [];
    for (const rootFolder of selectedRoots) {
      const built = buildWorkspaceItemsFromFolder(
        rootFolder,
        seenUrls,
        options.skipDuplicates,
        nextId
      );
      duplicatesSkippedCount += built.duplicatesSkipped;
      if (built.items.length > 0) {
        newWorkspaces.push({
          id: generateUniqueId('ws-imp'),
          name: rootFolder.title.slice(0, 48),
          icon: rootFolder.isSpeedDialRoot ? 'zap' : 'folder',
          items: built.items,
        });
        workspacesCount += 1;
        foldersCount += built.foldersAdded;
        bookmarksCount += built.bookmarksAdded;
      }
    }

    const finalWorkspaces =
      options.mergeStrategy === 'replace'
        ? newWorkspaces.length > 0
          ? newWorkspaces
          : currentState.workspaces
        : [...currentState.workspaces, ...newWorkspaces];

    const nextActiveWorkspaceId =
      options.mergeStrategy === 'replace'
        ? finalWorkspaces[0].id
        : newWorkspaces[0]?.id ?? currentState.activeWorkspaceId;

    return {
      nextState: {
        ...currentState,
        updatedAt: Date.now(),
        workspaces: finalWorkspaces,
        activeWorkspaceId: nextActiveWorkspaceId,
      },
      stats: {
        workspacesCount,
        foldersCount,
        bookmarksCount,
        duplicatesSkippedCount,
        unsafeUrlsSkippedCount: bundle.skippedUnsafeUrls,
      },
    };
  }

  // Placement mode: 'folders-in-current'
  const addedItems: SpeedDialItem[] = [];
  for (const rootFolder of selectedRoots) {
    if (rootFolder.children.length === 0) {
      const folderChildren: BookmarkTile[] = [];
      for (const bm of rootFolder.bookmarks) {
        const safeUrl = sanitizeHttpUrl(bm.url);
        if (!safeUrl) continue;
        const dedupKey = normalizeUrlForDedup(safeUrl);
        if (options.skipDuplicates && seenUrls.has(dedupKey)) {
          duplicatesSkippedCount += 1;
          continue;
        }
        seenUrls.add(dedupKey);
        folderChildren.push({
          id: nextId(),
          type: 'bookmark',
          title: bm.title.slice(0, 120),
          url: safeUrl,
          iconMode: 'auto',
        });
        bookmarksCount += 1;
      }
      if (folderChildren.length > 0) {
        addedItems.push({
          id: nextId(),
          type: 'folder',
          title: rootFolder.title.slice(0, 80),
          children: folderChildren,
        });
        foldersCount += 1;
      }
    } else {
      const built = buildWorkspaceItemsFromFolder(
        rootFolder,
        seenUrls,
        options.skipDuplicates,
        nextId
      );
      duplicatesSkippedCount += built.duplicatesSkipped;
      // Wrap direct bookmarks into a folder tile if root has a meaningful name
      const directBookmarks = built.items.filter(
        (i): i is BookmarkTile => i.type === 'bookmark'
      );
      const subFolders = built.items.filter(
        (i): i is FolderTile => i.type === 'folder'
      );
      if (directBookmarks.length > 0) {
        addedItems.push({
          id: nextId(),
          type: 'folder',
          title: rootFolder.title.slice(0, 80),
          children: directBookmarks,
        });
        foldersCount += 1;
      }
      addedItems.push(...subFolders);
      foldersCount += subFolders.length;
      bookmarksCount += built.bookmarksAdded;
    }
  }

  const nextWorkspaces = currentState.workspaces.map((ws) => {
    if (ws.id !== currentState.activeWorkspaceId) return ws;
    return {
      ...ws,
      items:
        options.mergeStrategy === 'replace'
          ? addedItems
          : [...ws.items, ...addedItems],
    };
  });

  return {
    nextState: {
      ...currentState,
      updatedAt: Date.now(),
      workspaces: nextWorkspaces,
    },
    stats: {
      workspacesCount: 1,
      foldersCount,
      bookmarksCount,
      duplicatesSkippedCount,
      unsafeUrlsSkippedCount: bundle.skippedUnsafeUrls,
    },
  };
}

export function computeImportPreviewStats(
  bundle: ParsedImportBundle,
  currentState: NexusAppState,
  options: ImportApplyOptions
): ImportPreviewStats {
  return applyImportBundleToState(bundle, currentState, options).stats;
}

const SYSTEM_TAB_URL_PREFIXES = [
  'chrome://',
  'edge://',
  'about:',
  'devtools://',
  'view-source:',
  'chrome-search://',
  'chrome-extension://',
  'moz-extension://',
  'safari-extension://',
  'opera://',
  'vivaldi://',
  'brave://',
];

/**
 * Returns true if the URL belongs to browser internal/system UI, extension pages,
 * or Nexus Tab's own extension origin and therefore should be excluded when exporting tabs.
 */
export function isSystemOrExtensionTabUrl(
  rawUrl: string,
  extensionOrigin?: string
): boolean {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  if (SYSTEM_TAB_URL_PREFIXES.some((prefix) => lower.startsWith(prefix))) {
    return true;
  }
  const safe = sanitizeHttpUrl(trimmed);
  if (!safe) return true;
  if (extensionOrigin) {
    try {
      const normalizedExtOrigin = extensionOrigin.trim().toLowerCase();
      if (
        normalizedExtOrigin &&
        new URL(safe).origin.toLowerCase() === normalizedExtOrigin
      ) {
        return true;
      }
    } catch {
      return true;
    }
  }
  return false;
}

/**
 * Collect normalized deduplication keys for every bookmark & folder child inside a single workspace.
 */
export function collectWorkspaceNormalizedUrlSet(workspace: Workspace): Set<string> {
  const urls = new Set<string>();
  for (const item of workspace.items) {
    if (item.type === 'bookmark') {
      const key = normalizeUrlForDedup(item.url);
      if (key) urls.add(key);
    } else {
      for (const child of item.children) {
        const key = normalizeUrlForDedup(child.url);
        if (key) urls.add(key);
      }
    }
  }
  return urls;
}

export interface DirectOpenTabsImportResult {
  nextState: NexusAppState;
  addedCount: number;
  skippedDuplicatesCount: number;
  skippedSystemCount: number;
}

/**
 * Export open browser tabs directly onto the currently active workspace grid as visual bookmark tiles.
 * Skips system/extension pages and URLs already present in the active workspace.
 */
export function importOpenTabsToActiveWorkspace(
  tabs: ReadonlyArray<{ title: string; url: string }>,
  currentState: NexusAppState,
  extensionOrigin?: string,
  unlockedWorkspaceIds?: ReadonlySet<string>
): DirectOpenTabsImportResult {
  const activeWs =
    currentState.workspaces.find((ws) => ws.id === currentState.activeWorkspaceId) ||
    currentState.workspaces[0];

  if (!activeWs || isWorkspaceLocked(activeWs, unlockedWorkspaceIds)) {
    return {
      nextState: currentState,
      addedCount: 0,
      skippedDuplicatesCount: 0,
      skippedSystemCount: 0,
    };
  }

  const seenUrls = collectWorkspaceNormalizedUrlSet(activeWs);
  const nextId = createIdFactory('tab-bm');
  const addedTiles: BookmarkTile[] = [];
  let skippedDuplicatesCount = 0;
  let skippedSystemCount = 0;

  for (const tab of tabs) {
    if (isSystemOrExtensionTabUrl(tab.url, extensionOrigin)) {
      skippedSystemCount += 1;
      continue;
    }
    const safeUrl = sanitizeHttpUrl(tab.url);
    if (!safeUrl) {
      skippedSystemCount += 1;
      continue;
    }
    const dedupKey = normalizeUrlForDedup(safeUrl);
    if (seenUrls.has(dedupKey)) {
      skippedDuplicatesCount += 1;
      continue;
    }
    seenUrls.add(dedupKey);
    addedTiles.push({
      id: nextId(),
      type: 'bookmark',
      title: (tab.title || '').trim().slice(0, 120) || titleFromUrlFallback(safeUrl),
      url: safeUrl,
      iconMode: 'auto',
    });
  }

  if (addedTiles.length === 0) {
    return {
      nextState: currentState,
      addedCount: 0,
      skippedDuplicatesCount,
      skippedSystemCount,
    };
  }

  const nextState: NexusAppState = {
    ...currentState,
    updatedAt: Date.now(),
    workspaces: currentState.workspaces.map((ws) =>
      ws.id === activeWs.id ? { ...ws, items: [...ws.items, ...addedTiles] } : ws
    ),
  };

  return {
    nextState,
    addedCount: addedTiles.length,
    skippedDuplicatesCount,
    skippedSystemCount,
  };
}

export interface DirectBrowserBookmarksImportResult {
  nextState: NexusAppState;
  bookmarksAdded: number;
  foldersAdded: number;
  duplicatesSkipped: number;
  unsafeUrlsSkipped: number;
}

/**
 * Flatten a parsed browser bookmark bundle directly onto the active workspace:
 * - Single root bookmarks become BookmarkTile items directly on the active grid.
 * - Subfolders become FolderTile cards directly on the active grid.
 * - Existing URLs in the active workspace are skipped.
 */
export function importParsedBookmarksDirectToActiveWorkspace(
  bundle: ParsedImportBundle,
  currentState: NexusAppState,
  unlockedWorkspaceIds?: ReadonlySet<string>
): DirectBrowserBookmarksImportResult {
  const activeWs =
    currentState.workspaces.find((ws) => ws.id === currentState.activeWorkspaceId) ||
    currentState.workspaces[0];

  if (!activeWs || isWorkspaceLocked(activeWs, unlockedWorkspaceIds)) {
    return {
      nextState: currentState,
      bookmarksAdded: 0,
      foldersAdded: 0,
      duplicatesSkipped: 0,
      unsafeUrlsSkipped: bundle.skippedUnsafeUrls,
    };
  }

  const seenUrls = collectWorkspaceNormalizedUrlSet(activeWs);
  const nextId = createIdFactory('bm-imp');
  const addedItems: SpeedDialItem[] = [];
  let bookmarksAdded = 0;
  let foldersAdded = 0;
  let duplicatesSkipped = 0;

  for (const rootSection of bundle.folders) {
    const built = buildWorkspaceItemsFromFolder(rootSection, seenUrls, true, nextId);
    addedItems.push(...built.items);
    bookmarksAdded += built.bookmarksAdded;
    foldersAdded += built.foldersAdded;
    duplicatesSkipped += built.duplicatesSkipped;
  }

  if (addedItems.length === 0) {
    return {
      nextState: currentState,
      bookmarksAdded: 0,
      foldersAdded: 0,
      duplicatesSkipped,
      unsafeUrlsSkipped: bundle.skippedUnsafeUrls,
    };
  }

  const nextState: NexusAppState = {
    ...currentState,
    updatedAt: Date.now(),
    workspaces: currentState.workspaces.map((ws) =>
      ws.id === activeWs.id ? { ...ws, items: [...ws.items, ...addedItems] } : ws
    ),
  };

  return {
    nextState,
    bookmarksAdded,
    foldersAdded,
    duplicatesSkipped,
    unsafeUrlsSkipped: bundle.skippedUnsafeUrls,
  };
}

export function importChromeBookmarksDirectToActiveWorkspace(
  nodes: ReadonlyArray<ChromeBookmarkTreeNode>,
  currentState: NexusAppState
): DirectBrowserBookmarksImportResult {
  const bundle = parseChromeBookmarkTree(nodes);
  return importParsedBookmarksDirectToActiveWorkspace(bundle, currentState);
}

