/**
 * Pure sender-verification helpers for MV3 extension messaging.
 * Ensures New Tab extension pages (which DO include sender.tab in Chromium!)
 * are allowed while content scripts on external origins remain strictly blocked.
 */

export interface RuntimeSenderLike {
  id?: unknown;
  url?: unknown;
  tab?: unknown;
}

function normalizeExtensionOrigin(extUrl: string): string {
  if (!extUrl) return '';
  return extUrl.endsWith('/') ? extUrl : `${extUrl}/`;
}

function extractSenderUrl(sender: RuntimeSenderLike): string {
  if (typeof sender.url === 'string' && sender.url.length > 0) {
    return sender.url;
  }
  if (
    sender.tab &&
    typeof sender.tab === 'object' &&
    typeof (sender.tab as { url?: unknown }).url === 'string'
  ) {
    return (sender.tab as { url: string }).url;
  }
  return '';
}

export function isAuthorizedExtensionPageSender(
  sender: unknown,
  runtimeId: string | undefined,
  extRootUrl: string
): boolean {
  const senderObj =
    sender && typeof sender === 'object' ? (sender as RuntimeSenderLike) : null;

  if (runtimeId && (!senderObj || senderObj.id !== runtimeId)) {
    return false;
  }
  if (!senderObj) {
    return !runtimeId;
  }

  const origin = normalizeExtensionOrigin(extRootUrl);
  const senderUrl = extractSenderUrl(senderObj);

  // In MV3 Chromium, extension pages opened in a tab (such as newtab / index.html)
  // carry sender.tab. Allow them ONLY when their URL strictly matches our extension origin.
  if (senderObj.tab !== undefined) {
    return Boolean(origin && senderUrl.startsWith(origin));
  }

  if (origin && senderUrl && !senderUrl.startsWith(origin)) {
    return false;
  }
  return true;
}

export function isAuthorizedOffscreenSender(
  sender: unknown,
  runtimeId: string | undefined,
  extRootUrl: string,
  offscreenUrl: string
): boolean {
  const senderObj =
    sender && typeof sender === 'object' ? (sender as RuntimeSenderLike) : null;
  if (senderObj && senderObj.tab !== undefined) {
    return false;
  }
  if (!isAuthorizedExtensionPageSender(sender, runtimeId, extRootUrl)) {
    return false;
  }
  if (offscreenUrl && typeof senderObj?.url === 'string') {
    return (
      senderObj.url === offscreenUrl ||
      senderObj.url.startsWith(`${offscreenUrl}?`) ||
      senderObj.url.startsWith(`${offscreenUrl}#`)
    );
  }
  return true;
}

export function isAuthorizedTabSwitcherSender(
  sender: unknown,
  runtimeId: string | undefined,
  extRootUrl: string
): boolean {
  if (typeof runtimeId !== 'string' || runtimeId.length === 0) {
    return false;
  }
  const senderObj =
    sender && typeof sender === 'object' ? (sender as RuntimeSenderLike) : null;
  if (!senderObj || senderObj.id !== runtimeId) {
    return false;
  }

  if (isAuthorizedExtensionPageSender(sender, runtimeId, extRootUrl)) {
    return true;
  }

  // Tab-switcher UI may also run as an injected content script inside a regular http/https tab
  const tabObj =
    senderObj.tab && typeof senderObj.tab === 'object'
      ? (senderObj.tab as { id?: unknown; url?: unknown })
      : null;
  if (
    !tabObj ||
    typeof tabObj.id !== 'number' ||
    !Number.isInteger(tabObj.id) ||
    tabObj.id <= 0
  ) {
    return false;
  }

  const senderUrl = extractSenderUrl(senderObj);
  if (!senderUrl) return false;
  try {
    const parsed = new URL(senderUrl);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}
