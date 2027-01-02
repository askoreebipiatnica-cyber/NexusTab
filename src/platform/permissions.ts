export type OptionalPermissionName = 'scripting';

interface ChromePermissionsArea {
  contains?: (
    permissions: { permissions: string[] },
    callback: (granted: boolean) => void
  ) => void;
  request?: (
    permissions: { permissions: string[] },
    callback: (granted: boolean) => void
  ) => void;
}

interface ChromeLikeGlobal {
  chrome?: {
    runtime?: {
      lastError?: { message?: string };
    };
    permissions?: ChromePermissionsArea;
  };
}

function getChromeGlobal(): ChromeLikeGlobal['chrome'] | undefined {
  return (globalThis as unknown as ChromeLikeGlobal).chrome;
}

function getChromeLastErrorMessage(): string | null {
  return getChromeGlobal()?.runtime?.lastError?.message ?? null;
}

/**
 * Safely check an optional MV3 permission (e.g. `'scripting'`).
 * Never throws when the API or permission is absent.
 */
export async function hasOptionalPermission(
  permission: OptionalPermissionName
): Promise<boolean> {
  const ch = getChromeGlobal();
  if (!ch?.permissions || typeof ch.permissions.contains !== 'function') {
    return false;
  }
  return new Promise((resolve) => {
    try {
      ch.permissions!.contains!({ permissions: [permission] }, (granted) => {
        if (getChromeLastErrorMessage()) {
          resolve(false);
          return;
        }
        resolve(Boolean(granted));
      });
    } catch {
      resolve(false);
    }
  });
}

/**
 * Request an optional MV3 permission strictly from a user click/gesture.
 * Returns `false` if unavailable or denied by the user.
 */
export function requestOptionalPermission(
  permission: OptionalPermissionName
): Promise<boolean> {
  const ch = getChromeGlobal();
  if (!ch?.permissions || typeof ch.permissions.request !== 'function') {
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    try {
      ch.permissions!.request!({ permissions: [permission] }, (granted) => {
        if (getChromeLastErrorMessage()) {
          resolve(false);
          return;
        }
        resolve(Boolean(granted));
      });
    } catch {
      resolve(false);
    }
  });
}
