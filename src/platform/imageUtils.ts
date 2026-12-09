/**
 * Strict image upload validation & client-side Canvas compression utility.
 * - Blocks `image/svg+xml` (which can embed executable `<script>` payloads) and non-image files.
 * - Enforces an 8 MB maximum raw file upload size.
 * - Compresses custom bookmark icons to max 128×128 px and custom desktop wallpapers
 *   with original aspect ratio preserved (longest side capped at 2560 px, no forced crop)
 *   to prevent `QuotaExceededError` in `localStorage` / `chrome.storage.local`.
 */

export const ALLOWED_IMAGE_MIME_TYPES: ReadonlySet<string> = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

export const MAX_IMAGE_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB

export type ImageValidationError = 'invalid_mime' | 'file_too_large' | 'decode_failed';

export function validateImageFile(
  file: File
): { valid: true } | { valid: false; error: ImageValidationError } {
  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type)) {
    return { valid: false, error: 'invalid_mime' };
  }
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) {
    return { valid: false, error: 'file_too_large' };
  }
  return { valid: true };
}

/**
 * Verify that a stored Data URL is strictly a safe raster image (`png`, `jpeg`, or `webp`)
 * and never `data:image/svg+xml` or `data:text/html`.
 */
export function isSafeRasterDataUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  return /^data:image\/(png|jpeg|jpg|webp);base64,[A-Za-z0-9+/=]+$/i.test(
    value.trim()
  );
}

/**
 * Compute uniform scaled dimensions that strictly preserve the original aspect ratio
 * without forcing 16:9 or square cropping.
 */
export function computeScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  maxWidth: number,
  maxHeight: number
): { width: number; height: number } {
  const safeW = Math.max(1, srcWidth);
  const safeH = Math.max(1, srcHeight);
  const scale = Math.min(1, maxWidth / safeW, maxHeight / safeH);
  return {
    width: Math.max(1, Math.round(safeW * scale)),
    height: Math.max(1, Math.round(safeH * scale)),
  };
}

/**
 * Resize and compress a validated image File using an HTMLCanvasElement.
 */
export function compressImageFile(
  file: File,
  options: {
    maxWidth: number;
    maxHeight: number;
    outputMime: 'image/jpeg' | 'image/png' | 'image/webp';
    quality?: number;
  }
): Promise<string> {
  return new Promise((resolve, reject) => {
    const check = validateImageFile(file);
    if (!check.valid) {
      reject(new Error(check.error));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('decode_failed'));
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('decode_failed'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = () => {
        const srcW = Math.max(1, img.naturalWidth || img.width);
        const srcH = Math.max(1, img.naturalHeight || img.height);
        const { width: targetW, height: targetH } = computeScaledDimensions(
          srcW,
          srcH,
          options.maxWidth,
          options.maxHeight
        );

        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('decode_failed'));
          return;
        }

        ctx.drawImage(img, 0, 0, targetW, targetH);
        const quality = options.quality ?? 0.85;
        let dataUrl = canvas.toDataURL(options.outputMime, quality);

        // Fallback to JPEG/PNG if browser doesn't encode WebP
        if (!isSafeRasterDataUrl(dataUrl)) {
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        resolve(dataUrl);
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}
