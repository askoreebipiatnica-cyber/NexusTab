import { BookmarkTile, EncryptedWorkspacePayload, FolderTile, SpeedDialItem } from '../state/types';
import { sanitizeHttpUrl } from '../state/domain';
import { isSafeRasterDataUrl } from '../platform/imageUtils';

export type EncryptedPayload = EncryptedWorkspacePayload;

export const PBKDF2_ITERATIONS = 210_000;
export const SALT_BYTE_LENGTH = 16;
export const IV_BYTE_LENGTH = 12;
export const MIN_PIN_LENGTH = 4;
export const AUTO_LOCK_IDLE_MS = 10 * 60 * 1000;

const BASE64_CHUNK_SIZE = 0x2000;
const FORBIDDEN_PROTO_KEYS: ReadonlySet<string> = new Set([
  '__proto__',
  'constructor',
  'prototype',
]);

export class InvalidPinError extends Error {
  constructor(message: string = 'Invalid workspace PIN') {
    super(message);
    this.name = 'InvalidPinError';
  }
}

function getSubtleCrypto(): SubtleCrypto {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || !cryptoApi.subtle) {
    throw new Error('Web Crypto API is not available in this environment');
  }
  return cryptoApi.subtle;
}

function getRandomBytes(length: number): Uint8Array<ArrayBuffer> {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('Web Crypto CSPRNG is not available in this environment');
  }
  const buffer = new ArrayBuffer(length);
  const bytes = new Uint8Array(buffer);
  cryptoApi.getRandomValues(bytes);
  return bytes;
}

/**
 * Chunk-safe Uint8Array -> Base64 conversion that never overflows the JS call stack
 * regardless of payload byte size.
 */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += BASE64_CHUNK_SIZE) {
    const slice = bytes.subarray(offset, offset + BASE64_CHUNK_SIZE);
    let chunk = '';
    for (let i = 0; i < slice.length; i += 1) {
      chunk += String.fromCharCode(slice[i]);
    }
    binary += chunk;
  }
  return btoa(binary);
}

/**
 * Strict Base64 -> Uint8Array decoder backed by a fresh ArrayBuffer.
 */
export function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  if (typeof base64 !== 'string' || base64.trim().length === 0) {
    throw new InvalidPinError('Malformed encrypted payload');
  }
  let binary: string;
  try {
    binary = atob(base64.trim());
  } catch {
    throw new InvalidPinError('Malformed encrypted payload');
  }
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBufferCopy(bytes: Uint8Array): Uint8Array<ArrayBuffer> {
  const buf = new ArrayBuffer(bytes.byteLength);
  const out = new Uint8Array(buf);
  out.set(bytes);
  return out;
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const proto = Object.getPrototypeOf(value);
  return proto === null || proto === Object.prototype;
}

function sanitizeDecryptedBookmark(raw: unknown, idx: number): BookmarkTile | null {
  if (!isPlainRecord(raw) || raw.type !== 'bookmark') return null;
  const rawUrl = typeof raw.url === 'string' ? raw.url : '';
  const safeUrl = sanitizeHttpUrl(rawUrl);
  if (!safeUrl) return null;

  const id =
    typeof raw.id === 'string' && raw.id.trim().length > 0
      ? raw.id.trim().slice(0, 80)
      : `bm-dec-${idx}`;
  const title =
    typeof raw.title === 'string' && raw.title.trim().length > 0
      ? raw.title.trim().slice(0, 120)
      : safeUrl;
  const customIcon = isSafeRasterDataUrl(raw.customIcon) ? raw.customIcon : undefined;
  const brandColor =
    typeof raw.brandColor === 'string' &&
    /^#[0-9a-fA-F]{3,8}$/.test(raw.brandColor.trim())
      ? raw.brandColor.trim()
      : undefined;

  return {
    id,
    type: 'bookmark',
    title,
    url: safeUrl,
    customIcon,
    iconMode: customIcon ? 'custom' : 'auto',
    brandColor,
  };
}

function sanitizeDecryptedItems(rawItems: unknown): SpeedDialItem[] {
  if (!Array.isArray(rawItems)) return [];
  const items: SpeedDialItem[] = [];

  rawItems.forEach((raw, idx) => {
    if (!isPlainRecord(raw)) return;
    if (raw.type === 'bookmark') {
      const bm = sanitizeDecryptedBookmark(raw, idx);
      if (bm) items.push(bm);
    } else if (raw.type === 'folder') {
      const childrenRaw = Array.isArray(raw.children) ? raw.children : [];
      const children: BookmarkTile[] = [];
      childrenRaw.forEach((cRaw, cIdx) => {
        const bm = sanitizeDecryptedBookmark(cRaw, cIdx);
        if (bm) children.push(bm);
      });
      if (children.length > 0) {
        const folder: FolderTile = {
          id:
            typeof raw.id === 'string' && raw.id.trim().length > 0
              ? raw.id.trim().slice(0, 80)
              : `fld-dec-${idx}`,
          type: 'folder',
          title:
            typeof raw.title === 'string' && raw.title.trim().length > 0
              ? raw.title.trim().slice(0, 80)
              : 'Folder',
          children,
        };
        items.push(folder);
      }
    }
  });

  return items;
}

export function isValidEncryptedPayload(
  raw: unknown
): raw is EncryptedWorkspacePayload {
  if (!isPlainRecord(raw)) return false;
  return (
    typeof raw.salt === 'string' &&
    raw.salt.trim().length > 0 &&
    typeof raw.iv === 'string' &&
    raw.iv.trim().length > 0 &&
    typeof raw.ciphertext === 'string' &&
    raw.ciphertext.trim().length > 0
  );
}

/**
 * Derive a non-extractable 256-bit AES-GCM CryptoKey from a user PIN and 16-byte salt
 * using PBKDF2-HMAC-SHA256 (210,000 iterations).
 */
export async function deriveKey(
  pin: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  if (typeof pin !== 'string' || pin.length < MIN_PIN_LENGTH) {
    throw new InvalidPinError(`PIN must be at least ${MIN_PIN_LENGTH} characters`);
  }

  const subtle = getSubtleCrypto();
  const encoder = new TextEncoder();
  const pinBytes = toArrayBufferCopy(encoder.encode(pin));
  const saltBytes = toArrayBufferCopy(salt);

  const keyMaterial = await subtle.importKey(
    'raw',
    pinBytes,
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    {
      name: 'AES-GCM',
      length: 256,
    },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt workspace Speed Dial items with fresh random 16-byte salt and 12-byte IV.
 */
export async function encryptWorkspaceItems(
  items: ReadonlyArray<SpeedDialItem>,
  pin: string
): Promise<EncryptedPayload> {
  if (typeof pin !== 'string' || pin.length < MIN_PIN_LENGTH) {
    throw new InvalidPinError(`PIN must be at least ${MIN_PIN_LENGTH} characters`);
  }

  const subtle = getSubtleCrypto();
  const salt = getRandomBytes(SALT_BYTE_LENGTH);
  const iv = getRandomBytes(IV_BYTE_LENGTH);
  const key = await deriveKey(pin, salt);

  const encoder = new TextEncoder();
  const plaintext = toArrayBufferCopy(encoder.encode(JSON.stringify(items)));

  const cipherBuffer = await subtle.encrypt(
    {
      name: 'AES-GCM',
      iv,
    },
    key,
    plaintext
  );

  return {
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(cipherBuffer)),
  };
}

/**
 * Decrypt an `EncryptedPayload` back into sanitized `SpeedDialItem[]`.
 * Throws `InvalidPinError` whenever the PIN is incorrect or authentication fails.
 */
export async function decryptWorkspaceItems(
  payload: EncryptedPayload,
  pin: string
): Promise<SpeedDialItem[]> {
  if (!isValidEncryptedPayload(payload) || typeof pin !== 'string' || pin.length === 0) {
    throw new InvalidPinError();
  }

  const salt = base64ToBytes(payload.salt);
  const iv = base64ToBytes(payload.iv);
  const ciphertext = base64ToBytes(payload.ciphertext);

  if (
    salt.byteLength !== SALT_BYTE_LENGTH ||
    iv.byteLength !== IV_BYTE_LENGTH ||
    ciphertext.byteLength === 0
  ) {
    throw new InvalidPinError('Invalid encrypted payload format');
  }

  const subtle = getSubtleCrypto();

  let key: CryptoKey;
  try {
    key = await deriveKey(pin, salt);
  } catch (err) {
    if (err instanceof InvalidPinError) throw err;
    throw new InvalidPinError();
  }

  let decryptedBuffer: ArrayBuffer;
  try {
    decryptedBuffer = await subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      ciphertext
    );
  } catch {
    throw new InvalidPinError();
  }

  try {
    const jsonText = new TextDecoder('utf-8', { fatal: true }).decode(decryptedBuffer);
    const parsed = JSON.parse(jsonText, (k, value) =>
      FORBIDDEN_PROTO_KEYS.has(k) ? undefined : value
    );
    if (!Array.isArray(parsed)) {
      throw new InvalidPinError('Corrupted workspace payload');
    }
    return sanitizeDecryptedItems(parsed);
  } catch (err) {
    if (err instanceof InvalidPinError) throw err;
    throw new InvalidPinError('Corrupted workspace payload');
  }
}
