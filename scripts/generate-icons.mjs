import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SIZES = [16, 32, 48, 128];
const OUT_DIR = path.resolve(process.cwd(), 'public', 'icons');

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function inRoundedRect(u, v, rx0, ry0, w, h, r) {
  if (u < rx0 || u > rx0 + w || v < ry0 || v > ry0 + h) return false;
  const cx0 = rx0 + r;
  const cx1 = rx0 + w - r;
  const cy0 = ry0 + r;
  const cy1 = ry0 + h - r;
  const dx = u < cx0 ? cx0 - u : u > cx1 ? u - cx1 : 0;
  const dy = v < cy0 ? cy0 - v : v > cy1 ? v - cy1 : 0;
  return dx * dx + dy * dy <= r * r;
}

function sampleNexusLogo512(u, v) {
  // Base squircle background (#091026 -> #163578)
  if (!inRoundedRect(u, v, 0, 0, 512, 512, 112)) {
    return null;
  }
  const t = Math.max(0, Math.min(1, v / 512));
  let r = 9 + t * (22 - 9);
  let g = 16 + t * (53 - 16);
  let b = 38 + t * (120 - 38);

  // Inactive right tab (#1E2D50)
  if (inRoundedRect(u, v, 252, 96, 144, 76, 24)) {
    r = 30;
    g = 45;
    b = 80;
  }

  // Active left tab (#F3F6FA)
  if (v <= 160 && inRoundedRect(u, v, 116, 96, 140, 88, 24)) {
    r = 243;
    g = 246;
    b = 250;
  }

  // Cyan indicator dot on active tab (#06D6F7)
  const ddx = u - 152;
  const ddy = v - 130;
  if (ddx * ddx + ddy * ddy <= 14 * 14) {
    r = 6;
    g = 214;
    b = 247;
  }

  // Main window frame (#F3F6FA)
  if (inRoundedRect(u, v, 92, 160, 328, 256, 34)) {
    r = 243;
    g = 246;
    b = 250;
  }

  // 2x2 rounded bookmark tiles
  if (inRoundedRect(u, v, 152, 187, 92, 92, 20)) return [8, 178, 212];
  if (inRoundedRect(u, v, 268, 187, 92, 92, 20)) return [37, 99, 235];
  if (inRoundedRect(u, v, 152, 299, 92, 92, 20)) return [15, 139, 125];
  if (inRoundedRect(u, v, 268, 299, 92, 92, 20)) return [91, 97, 230];

  return [r, g, b];
}

function createNexusLogoPng(size) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const raw = Buffer.alloc(size * (1 + size * 4));
  const sub = 4;
  const subTotal = sub * sub;

  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x += 1) {
      const px = rowStart + 1 + x * 4;
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let hit = 0;

      for (let sy = 0; sy < sub; sy += 1) {
        const v = ((y + (sy + 0.5) / sub) / size) * 512;
        for (let sx = 0; sx < sub; sx += 1) {
          const u = ((x + (sx + 0.5) / sub) / size) * 512;
          const color = sampleNexusLogo512(u, v);
          if (color) {
            sumR += color[0];
            sumG += color[1];
            sumB += color[2];
            hit += 1;
          }
        }
      }

      if (hit === 0) {
        raw[px] = 0;
        raw[px + 1] = 0;
        raw[px + 2] = 0;
        raw[px + 3] = 0;
      } else {
        raw[px] = Math.round(sumR / hit);
        raw[px + 1] = Math.round(sumG / hit);
        raw[px + 2] = Math.round(sumB / hit);
        raw[px + 3] = Math.round((hit / subTotal) * 255);
      }
    }
  }

  const idat = zlib.deflateSync(raw);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.mkdirSync(OUT_DIR, { recursive: true });
for (const size of SIZES) {
  const outPath = path.join(OUT_DIR, `icon-${size}.png`);
  fs.writeFileSync(outPath, createNexusLogoPng(size));
}
console.log(
  `Generated Nexus Tab PNG icons (${SIZES.map((s) => `${s}x${s}`).join(', ')}) in ${OUT_DIR}`
);
