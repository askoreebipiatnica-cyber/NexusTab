/**
 * Self-contained Shadow DOM Floating Tab Switcher Overlay for Nexus Tab (Alt+W).
 * Bundled as a standalone IIFE (`dist/tab-switcher.js`) with zero external chunk imports.
 * Security: Strict DOM APIs only (`createElement`, `createElementNS`, `textContent`) —
 * zero raw HTML string injection.
 */

export interface OverlayTabItem {
  id: number;
  windowId: number;
  title: string;
  url: string;
  domain: string;
  favIconUrl?: string;
  active: boolean;
  isCurrentWindow: boolean;
}

export interface OverlayThemePalette {
  contrast: 'light' | 'dark';
  surfaceModal: string;
  surfaceInput: string;
  surfaceHover: string;
  surfaceActive: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  borderStrong: string;
  panelShadow: string;
  accent: string;
  accentSoft: string;
  accentContrast: string;
}

export interface OverlayLabels {
  searchPlaceholder: string;
  footerHint: string;
  emptySearch: string;
  currentBadge: string;
  otherWindowBadge: string;
  closeTabAria: string;
  tabsCount: string;
}

export interface OverlayCommandPayload {
  tabs: OverlayTabItem[];
  themeMode: string;
  darkPalette: OverlayThemePalette;
  lightPalette: OverlayThemePalette;
  labels: OverlayLabels;
}

interface ChromeContentRuntime {
  runtime?: {
    lastError?: { message?: string };
    sendMessage?: (
      message: unknown,
      callback?: (response?: unknown) => void
    ) => Promise<unknown> | void;
    onMessage?: {
      addListener: (
        listener: (
          message: unknown,
          sender: unknown,
          sendResponse: (response?: unknown) => void
        ) => boolean | void
      ) => void;
    };
  };
}

const HOST_ATTR = 'data-nexus-tab-switcher';
const SVG_NS = 'http://www.w3.org/2000/svg';
const SAFE_ICON_DATA_RE =
  /^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,[A-Za-z0-9+/=]+$/i;

export function sanitizeOverlayFavicon(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 120_000) return undefined;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (SAFE_ICON_DATA_RE.test(trimmed)) return trimmed;
  return undefined;
}

export function filterOverlayTabs(
  tabs: ReadonlyArray<OverlayTabItem>,
  query: string
): OverlayTabItem[] {
  const clean = query.trim().toLowerCase();
  if (!clean) return [...tabs];
  return tabs.filter((tab) => {
    const title = tab.title.toLowerCase();
    const domain = tab.domain.toLowerCase();
    const url = tab.url.toLowerCase();
    return title.includes(clean) || domain.includes(clean) || url.includes(clean);
  });
}

function getChromeContent(): ChromeContentRuntime | null {
  const g = globalThis as unknown as { chrome?: ChromeContentRuntime };
  return g.chrome ?? null;
}

function sendRuntimeMessage<T = unknown>(message: unknown): Promise<T | null> {
  const chromeApi = getChromeContent();
  if (!chromeApi?.runtime?.sendMessage) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const maybePromise = chromeApi.runtime!.sendMessage!(message, (response) => {
        if (chromeApi.runtime?.lastError) {
          resolve(null);
          return;
        }
        resolve((response as T) ?? null);
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<unknown>)
          .then((response) => resolve((response as T) ?? null))
          .catch(() => resolve(null));
      }
    } catch {
      resolve(null);
    }
  });
}

function resolveActivePalette(payload: OverlayCommandPayload): OverlayThemePalette {
  if (payload.themeMode === 'auto') {
    const prefersDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    return prefersDark ? payload.darkPalette : payload.lightPalette;
  }
  return payload.darkPalette;
}

function formatTabsCount(template: string, count: number): string {
  return template.replace(/\{count\}/g, String(count));
}

function createSvgIcon(pathD: string, size: number, strokeWidth = 2): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', String(size));
  svg.setAttribute('height', String(size));
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', String(strokeWidth));
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', pathD);
  svg.appendChild(path);
  return svg;
}

interface OverlaySession {
  host: HTMLDivElement;
  shadow: ShadowRoot;
  payload: OverlayCommandPayload;
  allTabs: OverlayTabItem[];
  filteredTabs: OverlayTabItem[];
  selectedIndex: number;
  query: string;
  searchInput: HTMLInputElement;
  listEl: HTMLDivElement;
  countEl: HTMLSpanElement;
  stepSelection: (delta: number) => void;
  close: () => void;
}

let activeSession: OverlaySession | null = null;

function buildOverlayStyles(p: OverlayThemePalette): string {
  const backdropBg =
    p.contrast === 'dark' ? 'rgba(6, 9, 15, 0.56)' : 'rgba(15, 23, 42, 0.34)';
  const rowSelectedBg =
    p.contrast === 'dark' ? 'rgba(255, 255, 255, 0.12)' : 'rgba(15, 23, 42, 0.08)';
  const kbdBg =
    p.contrast === 'dark' ? 'rgba(255, 255, 255, 0.08)' : 'rgba(15, 23, 42, 0.07)';

  return `
    :host {
      all: initial;
      position: fixed;
      inset: 0;
      z-index: 2147483647;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Inter, sans-serif;
      color: ${p.textPrimary};
      -webkit-font-smoothing: antialiased;
    }
    *, *::before, *::after {
      box-sizing: border-box;
    }
    .backdrop {
      position: fixed;
      inset: 0;
      background: ${backdropBg};
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
      display: flex;
      align-items: flex-start;
      justify-content: center;
      padding: clamp(48px, 12vh, 130px) 16px 24px;
    }
    .panel {
      width: min(600px, calc(100vw - 32px));
      max-height: min(72vh, 560px);
      display: flex;
      flex-direction: column;
      border-radius: 18px;
      background: ${p.surfaceModal};
      border: 1px solid ${p.borderStrong};
      box-shadow: ${p.panelShadow};
      backdrop-filter: blur(30px) saturate(165%);
      -webkit-backdrop-filter: blur(30px) saturate(165%);
      overflow: hidden;
      color: ${p.textPrimary};
    }
    .header {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 12px 14px;
      border-bottom: 1px solid ${p.borderSubtle};
      background: ${p.surfaceInput};
    }
    .search-icon {
      color: ${p.textMuted};
      display: inline-flex;
      flex-shrink: 0;
    }
    .search-input {
      flex: 1;
      min-width: 0;
      border: none;
      outline: none;
      background: transparent;
      color: ${p.textPrimary};
      font-family: inherit;
      font-size: 14px;
      font-weight: 500;
      line-height: 1.4;
      padding: 2px 0;
    }
    .search-input::placeholder {
      color: ${p.textMuted};
    }
    .count-badge {
      flex-shrink: 0;
      font-size: 11px;
      font-weight: 600;
      color: ${p.textSecondary};
      background: ${kbdBg};
      border: 1px solid ${p.borderSubtle};
      border-radius: 999px;
      padding: 3px 9px;
      line-height: 1.2;
      white-space: nowrap;
    }
    .list {
      flex: 1;
      overflow-y: auto;
      padding: 8px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .list::-webkit-scrollbar {
      width: 6px;
    }
    .list::-webkit-scrollbar-thumb {
      background: ${p.borderStrong};
      border-radius: 999px;
    }
    .row {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 9px 11px;
      border-radius: 12px;
      border: 1px solid transparent;
      cursor: pointer;
      user-select: none;
      transition: background-color 110ms ease, border-color 110ms ease;
    }
    .row:hover {
      background: ${p.surfaceHover};
    }
    .row.selected {
      background: ${rowSelectedBg};
      border-color: ${p.accent};
      box-shadow: inset 3px 0 0 ${p.accent};
    }
    .icon-box {
      width: 28px;
      height: 28px;
      border-radius: 8px;
      background: ${p.surfaceInput};
      border: 1px solid ${p.borderSubtle};
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      overflow: hidden;
      font-size: 12px;
      font-weight: 700;
      color: ${p.textSecondary};
      text-transform: uppercase;
    }
    .icon-img {
      width: 18px;
      height: 18px;
      object-fit: contain;
      display: block;
    }
    .meta {
      flex: 1;
      min-width: 0;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .title-line {
      display: flex;
      align-items: center;
      gap: 6px;
      min-width: 0;
    }
    .title {
      font-size: 13px;
      font-weight: 600;
      color: ${p.textPrimary};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      min-width: 0;
    }
    .domain {
      font-size: 11px;
      color: ${p.textMuted};
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .badge {
      flex-shrink: 0;
      font-size: 10px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 6px;
      line-height: 1.4;
      white-space: nowrap;
    }
    .badge-current {
      background: ${p.accentSoft};
      color: ${p.accent};
    }
    .badge-window {
      background: ${kbdBg};
      color: ${p.textSecondary};
    }
    .close-btn {
      flex-shrink: 0;
      width: 26px;
      height: 26px;
      border: none;
      border-radius: 8px;
      background: transparent;
      color: ${p.textMuted};
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      opacity: 0.7;
      transition: background-color 110ms ease, color 110ms ease, opacity 110ms ease;
    }
    .row.selected .close-btn,
    .row:hover .close-btn {
      opacity: 1;
    }
    .close-btn:hover {
      background: ${p.surfaceActive};
      color: ${p.textPrimary};
    }
    .empty {
      padding: 36px 16px;
      text-align: center;
      font-size: 13px;
      color: ${p.textMuted};
    }
    .footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 14px;
      border-top: 1px solid ${p.borderSubtle};
      background: ${p.surfaceInput};
      font-size: 11px;
      color: ${p.textMuted};
    }
  `;
}

function buildFaviconBox(tab: OverlayTabItem): HTMLDivElement {
  const box = document.createElement('div');
  box.className = 'icon-box';

  const fallbackText =
    (tab.domain.replace(/^www\./i, '').charAt(0) || tab.title.charAt(0) || 'T').toUpperCase();
  const safeSrc = sanitizeOverlayFavicon(tab.favIconUrl);

  if (safeSrc) {
    const img = document.createElement('img');
    img.className = 'icon-img';
    img.referrerPolicy = 'no-referrer';
    img.src = safeSrc;
    img.alt = '';
    img.addEventListener('error', () => {
      img.remove();
      box.textContent = fallbackText;
    });
    box.appendChild(img);
  } else {
    box.textContent = fallbackText;
  }
  return box;
}

function renderSessionRows(session: OverlaySession): void {
  const { listEl, filteredTabs, selectedIndex, payload, countEl } = session;
  listEl.replaceChildren();
  countEl.textContent = formatTabsCount(payload.labels.tabsCount, filteredTabs.length);

  if (filteredTabs.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = payload.labels.emptySearch;
    listEl.appendChild(empty);
    return;
  }

  let selectedRowEl: HTMLDivElement | null = null;

  filteredTabs.forEach((tab, idx) => {
    const row = document.createElement('div');
    row.className = idx === selectedIndex ? 'row selected' : 'row';
    row.setAttribute('role', 'option');
    row.setAttribute('aria-selected', idx === selectedIndex ? 'true' : 'false');

    const iconBox = buildFaviconBox(tab);
    const meta = document.createElement('div');
    meta.className = 'meta';

    const titleLine = document.createElement('div');
    titleLine.className = 'title-line';

    const titleEl = document.createElement('span');
    titleEl.className = 'title';
    titleEl.textContent = tab.title;
    titleLine.appendChild(titleEl);

    if (tab.active) {
      const badge = document.createElement('span');
      badge.className = 'badge badge-current';
      badge.textContent = payload.labels.currentBadge;
      titleLine.appendChild(badge);
    } else if (!tab.isCurrentWindow) {
      const badge = document.createElement('span');
      badge.className = 'badge badge-window';
      badge.textContent = payload.labels.otherWindowBadge;
      titleLine.appendChild(badge);
    }

    const domainEl = document.createElement('div');
    domainEl.className = 'domain';
    domainEl.textContent = tab.domain;

    meta.appendChild(titleLine);
    meta.appendChild(domainEl);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'close-btn';
    closeBtn.setAttribute('aria-label', payload.labels.closeTabAria);
    closeBtn.title = payload.labels.closeTabAria;
    closeBtn.appendChild(createSvgIcon('M18 6 6 18M6 6l12 12', 14, 2));

    closeBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      void closeTargetedTab(session, tab.id);
    });

    row.addEventListener('mouseenter', () => {
      if (session.selectedIndex !== idx) {
        session.selectedIndex = idx;
        updateSelectionClasses(session);
      }
    });

    row.addEventListener('click', () => {
      void commitTabSwitch(session, tab);
    });

    row.appendChild(iconBox);
    row.appendChild(meta);
    row.appendChild(closeBtn);
    listEl.appendChild(row);

    if (idx === selectedIndex) {
      selectedRowEl = row;
    }
  });

  if (selectedRowEl) {
    (selectedRowEl as HTMLDivElement).scrollIntoView({ block: 'nearest' });
  }
}

function updateSelectionClasses(session: OverlaySession): void {
  const rows = session.listEl.querySelectorAll<HTMLDivElement>('.row');
  rows.forEach((row, idx) => {
    const isSelected = idx === session.selectedIndex;
    row.classList.toggle('selected', isSelected);
    row.setAttribute('aria-selected', isSelected ? 'true' : 'false');
    if (isSelected) {
      row.scrollIntoView({ block: 'nearest' });
    }
  });
}

function isPositiveTabId(id: unknown): id is number {
  return typeof id === 'number' && Number.isInteger(id) && id > 0;
}

async function commitTabSwitch(
  session: OverlaySession,
  tab: OverlayTabItem
): Promise<void> {
  session.close();
  if (!isPositiveTabId(tab.id)) return;
  await sendRuntimeMessage({
    type: 'NEXUS_SWITCH_TAB',
    tabId: tab.id,
    windowId: tab.windowId,
  });
}

async function closeTargetedTab(
  session: OverlaySession,
  tabId: number
): Promise<void> {
  if (!isPositiveTabId(tabId)) return;
  session.allTabs = session.allTabs.filter((t) => t.id !== tabId);
  session.filteredTabs = filterOverlayTabs(session.allTabs, session.query);
  if (session.filteredTabs.length === 0) {
    session.selectedIndex = 0;
  } else if (session.selectedIndex >= session.filteredTabs.length) {
    session.selectedIndex = session.filteredTabs.length - 1;
  }
  renderSessionRows(session);

  const response = await sendRuntimeMessage<{
    ok?: boolean;
    tabs?: OverlayTabItem[];
  }>({
    type: 'NEXUS_CLOSE_TAB',
    tabId,
  });

  if (response && Array.isArray(response.tabs)) {
    if (activeSession !== session) return;
    session.allTabs = response.tabs.filter(
      (t) => Boolean(t && typeof t === 'object' && isPositiveTabId(t.id))
    );
    session.filteredTabs = filterOverlayTabs(session.allTabs, session.query);
    if (session.filteredTabs.length === 0) {
      session.selectedIndex = 0;
    } else if (session.selectedIndex >= session.filteredTabs.length) {
      session.selectedIndex = session.filteredTabs.length - 1;
    }
    renderSessionRows(session);
  }
}

export function openTabSwitcherOverlay(payload: OverlayCommandPayload): void {
  if (typeof document === 'undefined') return;

  if (activeSession) {
    activeSession.stepSelection(1);
    activeSession.searchInput.focus();
    return;
  }

  document.querySelectorAll(`[${HOST_ATTR}="true"]`).forEach((el) => el.remove());

  const host = document.createElement('div');
  host.setAttribute(HOST_ATTR, 'true');

  const shadow = host.attachShadow({ mode: 'closed' });
  const palette = resolveActivePalette(payload);

  const styleEl = document.createElement('style');
  styleEl.textContent = buildOverlayStyles(palette);

  const backdrop = document.createElement('div');
  backdrop.className = 'backdrop';

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'true');

  const header = document.createElement('div');
  header.className = 'header';

  const searchIconWrap = document.createElement('span');
  searchIconWrap.className = 'search-icon';
  searchIconWrap.appendChild(
    createSvgIcon('M21 21l-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z', 16, 2)
  );

  const searchInput = document.createElement('input');
  searchInput.type = 'text';
  searchInput.className = 'search-input';
  searchInput.placeholder = payload.labels.searchPlaceholder;
  searchInput.autocomplete = 'off';
  searchInput.spellcheck = false;

  const countEl = document.createElement('span');
  countEl.className = 'count-badge';

  header.appendChild(searchIconWrap);
  header.appendChild(searchInput);
  header.appendChild(countEl);

  const listEl = document.createElement('div');
  listEl.className = 'list';
  listEl.setAttribute('role', 'listbox');

  const footer = document.createElement('div');
  footer.className = 'footer';
  footer.textContent = payload.labels.footerHint;

  panel.appendChild(header);
  panel.appendChild(listEl);
  panel.appendChild(footer);
  backdrop.appendChild(panel);
  shadow.appendChild(styleEl);
  shadow.appendChild(backdrop);

  const initialTabs = Array.isArray(payload.tabs)
    ? payload.tabs.filter(
        (t) => Boolean(t && typeof t === 'object' && isPositiveTabId(t.id))
      )
    : [];
  const initialSelected = initialTabs.length > 1 ? 1 : 0;

  const close = () => {
    window.removeEventListener('keydown', onWindowKeyDown, true);
    host.remove();
    if (activeSession?.host === host) {
      activeSession = null;
    }
  };

  const session: OverlaySession = {
    host,
    shadow,
    payload,
    allTabs: initialTabs,
    filteredTabs: [...initialTabs],
    selectedIndex: initialSelected,
    query: '',
    searchInput,
    listEl,
    countEl,
    stepSelection(delta: number) {
      const len = session.filteredTabs.length;
      if (len === 0) return;
      session.selectedIndex = (session.selectedIndex + delta + len) % len;
      updateSelectionClasses(session);
    },
    close,
  };

  activeSession = session;

  searchInput.addEventListener('input', () => {
    session.query = searchInput.value;
    session.filteredTabs = filterOverlayTabs(session.allTabs, session.query);
    session.selectedIndex = 0;
    renderSessionRows(session);
  });

  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      session.close();
    }
  });

  const onWindowKeyDown = (e: KeyboardEvent) => {
    if (!activeSession || activeSession !== session) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      session.close();
      return;
    }

    if (e.altKey && e.code === 'KeyW') {
      e.preventDefault();
      e.stopPropagation();
      session.stepSelection(e.shiftKey ? -1 : 1);
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      session.stepSelection(1);
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      session.stepSelection(-1);
      return;
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      session.stepSelection(e.shiftKey ? -1 : 1);
      return;
    }

    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const targetTab = session.filteredTabs[session.selectedIndex];
      if (targetTab) {
        void commitTabSwitch(session, targetTab);
      }
      return;
    }

    if (
      e.key === 'Delete' ||
      (e.key === 'Backspace' && searchInput.value.length === 0)
    ) {
      const targetTab = session.filteredTabs[session.selectedIndex];
      if (targetTab) {
        e.preventDefault();
        e.stopPropagation();
        void closeTargetedTab(session, targetTab.id);
      }
    }
  };

  window.addEventListener('keydown', onWindowKeyDown, true);
  renderSessionRows(session);

  (document.documentElement || document.body).appendChild(host);
  requestAnimationFrame(() => {
    searchInput.focus();
  });
}

export function registerTabSwitcherListener(): void {
  const g = globalThis as unknown as Record<string, unknown>;
  if (g.__nexusTabSwitcherRegistered) {
    return;
  }
  const chromeApi = getChromeContent();
  if (!chromeApi?.runtime?.onMessage?.addListener) {
    return;
  }
  g.__nexusTabSwitcherRegistered = true;

  chromeApi.runtime.onMessage.addListener((message, sender, sendResponse) => {
    const runtimeId = (chromeApi.runtime as { id?: string } | undefined)?.id;
    const senderObj =
      sender && typeof sender === 'object'
        ? (sender as { id?: unknown; tab?: unknown })
        : null;
    const senderId = senderObj?.id;
    const senderTab = senderObj?.tab;
    if (
      typeof runtimeId !== 'string' ||
      runtimeId.length === 0 ||
      senderId !== runtimeId ||
      senderTab !== undefined
    ) {
      return undefined;
    }
    if (!message || typeof message !== 'object') return undefined;
    const msg = message as { type?: unknown; payload?: unknown };
    if (msg.type === 'NEXUS_TAB_SWITCHER_COMMAND' && msg.payload && typeof msg.payload === 'object') {
      const payload = msg.payload as OverlayCommandPayload;
      if (!Array.isArray(payload.tabs)) {
        return undefined;
      }
      openTabSwitcherOverlay(payload);
      try {
        sendResponse({ ok: true });
      } catch {
        // Ignore if sender port already closed
      }
      return undefined;
    }
    return undefined;
  });
}

registerTabSwitcherListener();
