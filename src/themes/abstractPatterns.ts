/**
 * Pure, 100% local & offline SVG vector abstract compositions for all 10 Nexus Tab themes.
 * Uses encoded `data:image/svg+xml` data URIs with low-contrast strokes, blurred light washes,
 * architectural grids, and delicate `feTurbulence` micro-grain — zero external network requests,
 * CSP-compliant, and razor-sharp on 2K/4K displays.
 */

export type AbstractThemeId =
  | 'auto'
  | 'macos-light'
  | 'macos-dark'
  | 'amoled-obsidian'
  | 'nordic-frost'
  | 'sonoma-dusk'
  | 'evergreen'
  | 'midnight-indigo'
  | 'warm-paper'
  | 'graphite-mono';

export type AbstractTextureIntensity = 'off' | 'soft' | 'vivid';

export const ABSTRACT_TEXTURE_INTENSITIES: ReadonlyArray<AbstractTextureIntensity> = [
  'off',
  'soft',
  'vivid',
];

const WALLPAPER_TO_ABSTRACT_ID: Record<string, AbstractThemeId> = {
  'sequoia-twilight': 'macos-dark',
  'sequoia-day': 'macos-light',
  'amoled-obsidian': 'amoled-obsidian',
  'nordic-frost': 'nordic-frost',
  'sonoma-dusk': 'sonoma-dusk',
  'evergreen-forest': 'evergreen',
  'midnight-indigo': 'midnight-indigo',
  'warm-paper': 'warm-paper',
  'cupertino-slate': 'graphite-mono',
};

function fmt(n: number): string {
  return Number(n.toFixed(3)).toString();
}

function encodeSvgCssUrl(svgBody: string): string {
  const compact = svgBody.replace(/\s+/g, ' ').trim();
  return `url("data:image/svg+xml,${encodeURIComponent(compact)}")`;
}

function resolveOpacityScale(intensity: AbstractTextureIntensity): number {
  if (intensity === 'vivid') return 1.7;
  if (intensity === 'soft') return 1.0;
  return 0;
}

/**
 * 1. Frosted Glass Arcs & Spheres (macos-light)
 * Translucent overlapping geometric arcs & luminous frosted spheres over airy light mist.
 */
function buildMacosLightSvg(scale: number): string {
  const a1 = fmt(0.42 * scale);
  const a2 = fmt(0.28 * scale);
  const s1 = fmt(0.065 * scale);
  const s2 = fmt(0.05 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="gl1" cx="28%" cy="28%" r="65%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="${a1}"/>
        <stop offset="65%" stop-color="#e0f2fe" stop-opacity="${fmt(0.12 * scale)}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="gl2" cx="76%" cy="68%" r="60%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="${a2}"/>
        <stop offset="60%" stop-color="#c7d2fe" stop-opacity="${fmt(0.11 * scale)}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </radialGradient>
      <filter id="n1"><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <circle cx="320" cy="210" r="340" fill="url(#gl1)"/>
    <circle cx="1290" cy="670" r="410" fill="url(#gl2)"/>
    <g fill="none" stroke-linecap="round">
      <circle cx="320" cy="210" r="340" stroke="#ffffff" stroke-opacity="${a1}" stroke-width="1.5"/>
      <circle cx="320" cy="210" r="470" stroke="#0f172a" stroke-opacity="${s2}" stroke-width="1"/>
      <circle cx="1290" cy="670" r="410" stroke="#ffffff" stroke-opacity="${a2}" stroke-width="1.5"/>
      <circle cx="1290" cy="670" r="560" stroke="#0284c7" stroke-opacity="${s1}" stroke-width="1.1"/>
      <path d="M -80 760 A 920 920 0 0 1 1180 -90" stroke="#0f172a" stroke-opacity="${s2}" stroke-width="1.2"/>
      <path d="M 480 980 A 840 840 0 0 1 1680 180" stroke="#ffffff" stroke-opacity="${a2}" stroke-width="1.5"/>
    </g>
    <rect width="1600" height="900" filter="url(#n1)" opacity="${fmt(0.024 * scale)}"/>
  </svg>`;
}

/**
 * 2. Liquid Silk Waves (macos-dark)
 * Deep smooth liquid cobalt & indigo ribbons with delicate luminous crests.
 */
function buildMacosDarkSvg(scale: number): string {
  const f1 = fmt(0.095 * scale);
  const f2 = fmt(0.075 * scale);
  const st1 = fmt(0.12 * scale);
  const st2 = fmt(0.07 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="sl1" x1="0%" y1="15%" x2="100%" y2="85%">
        <stop offset="0%" stop-color="#60a5fa" stop-opacity="${f1}"/>
        <stop offset="52%" stop-color="#818cf8" stop-opacity="${f2}"/>
        <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="sl2" x1="100%" y1="10%" x2="0%" y2="90%">
        <stop offset="0%" stop-color="#818cf8" stop-opacity="${f1}"/>
        <stop offset="60%" stop-color="#3b82f6" stop-opacity="${fmt(0.045 * scale)}"/>
        <stop offset="100%" stop-color="#0f172a" stop-opacity="0"/>
      </linearGradient>
      <filter id="n2"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <path d="M -60 540 C 310 390, 620 670, 990 520 C 1270 405, 1460 440, 1660 350 L 1660 940 L -60 940 Z" fill="url(#sl1)"/>
    <path d="M -60 660 C 380 760, 740 500, 1140 620 C 1380 690, 1520 600, 1660 560 L 1660 940 L -60 940 Z" fill="url(#sl2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -60 540 C 310 390, 620 670, 990 520 C 1270 405, 1460 440, 1660 350" stroke="#93c5fd" stroke-opacity="${st1}" stroke-width="1.3"/>
      <path d="M -60 660 C 380 760, 740 500, 1140 620 C 1380 690, 1520 600, 1660 560" stroke="#c7d2fe" stroke-opacity="${st2}" stroke-width="1"/>
      <path d="M -60 260 C 360 150, 790 360, 1220 210 C 1420 140, 1560 170, 1660 130" stroke="#60a5fa" stroke-opacity="${st2}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n2)" opacity="${fmt(0.025 * scale)}"/>
  </svg>`;
}

/**
 * 3. Architectural Isometric Grid & Micro-Dots with Vignette (amoled-obsidian)
 * Precision hairline isometric lattice & vertex dots masked softly into true OLED black.
 */
function buildAmoledObsidianSvg(scale: number): string {
  const lineOp = fmt(0.11 * scale);
  const dotOp = fmt(0.14 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <pattern id="iso" width="96" height="55.426" patternUnits="userSpaceOnUse">
        <path d="M 48 0 L 96 27.713 L 48 55.426 L 0 27.713 Z" fill="none" stroke="#94a3b8" stroke-opacity="${lineOp}" stroke-width="0.75"/>
        <circle cx="48" cy="0" r="1.1" fill="#38bdf8" fill-opacity="${dotOp}"/>
        <circle cx="0" cy="27.713" r="1.1" fill="#38bdf8" fill-opacity="${dotOp}"/>
        <circle cx="96" cy="27.713" r="1.1" fill="#38bdf8" fill-opacity="${dotOp}"/>
      </pattern>
      <radialGradient id="vig" cx="50%" cy="42%" r="58%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="1"/>
        <stop offset="55%" stop-color="#ffffff" stop-opacity="0.55"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0.06"/>
      </radialGradient>
      <mask id="vmask"><rect width="1600" height="900" fill="url(#vig)"/></mask>
    </defs>
    <rect width="1600" height="900" fill="url(#iso)" mask="url(#vmask)"/>
    <path d="M 160 720 L 800 350 L 1440 720" fill="none" stroke="#38bdf8" stroke-opacity="${fmt(0.08 * scale)}" stroke-width="1"/>
  </svg>`;
}

/**
 * 4. Smooth Aurora Ribbons (nordic-frost)
 * Calm Nordic sky curtains drifting across the upper arctic horizon.
 */
function buildNordicFrostSvg(scale: number): string {
  const a1 = fmt(0.13 * scale);
  const a2 = fmt(0.095 * scale);
  const st = fmt(0.12 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="au1" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stop-color="#88c0d0" stop-opacity="${a1}"/>
        <stop offset="50%" stop-color="#8fbcbb" stop-opacity="${a2}"/>
        <stop offset="100%" stop-color="#81a1c1" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="au2" x1="80%" y1="10%" x2="10%" y2="85%">
        <stop offset="0%" stop-color="#a3be8c" stop-opacity="${fmt(0.06 * scale)}"/>
        <stop offset="48%" stop-color="#88c0d0" stop-opacity="${a2}"/>
        <stop offset="100%" stop-color="#2e3440" stop-opacity="0"/>
      </linearGradient>
      <filter id="n4"><feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <path d="M -80 280 C 260 120, 560 410, 960 220 C 1220 96, 1440 190, 1680 90 L 1680 430 C 1380 510, 1140 350, 820 470 C 460 605, 190 420, -80 520 Z" fill="url(#au1)"/>
    <path d="M -80 420 C 310 560, 680 290, 1080 430 C 1330 518, 1500 390, 1680 340 L 1680 650 C 1360 730, 1080 560, 740 660 C 420 755, 160 610, -80 690 Z" fill="url(#au2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -80 280 C 260 120, 560 410, 960 220 C 1220 96, 1440 190, 1680 90" stroke="#d8dee9" stroke-opacity="${st}" stroke-width="1.2"/>
      <path d="M -80 420 C 310 560, 680 290, 1080 430 C 1330 518, 1500 390, 1680 340" stroke="#88c0d0" stroke-opacity="${st}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n4)" opacity="${fmt(0.025 * scale)}"/>
  </svg>`;
}

/**
 * 5. Soft Ambient Prisms (sonoma-dusk)
 * Restrained diagonal light beams & warm amber-rose translucent planes.
 */
function buildSonomaDuskSvg(scale: number): string {
  const b1 = fmt(0.11 * scale);
  const b2 = fmt(0.08 * scale);
  const st = fmt(0.10 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="pr1" x1="100%" y1="0%" x2="20%" y2="100%">
        <stop offset="0%" stop-color="#fdba74" stop-opacity="${b1}"/>
        <stop offset="55%" stop-color="#fb923c" stop-opacity="${fmt(0.04 * scale)}"/>
        <stop offset="100%" stop-color="#2a1829" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="pr2" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#f43f5e" stop-opacity="${b2}"/>
        <stop offset="65%" stop-color="#fb923c" stop-opacity="${fmt(0.035 * scale)}"/>
        <stop offset="100%" stop-color="#1c1326" stop-opacity="0"/>
      </linearGradient>
      <filter id="n5"><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <polygon points="940,-40 1640,-40 1080,940 380,940" fill="url(#pr1)"/>
    <polygon points="-40,180 620,-40 1180,940 -40,940" fill="url(#pr2)"/>
    <g fill="none">
      <line x1="940" y1="-40" x2="380" y2="940" stroke="#fed7aa" stroke-opacity="${st}" stroke-width="1.2"/>
      <line x1="1260" y1="-40" x2="720" y2="940" stroke="#fda4af" stroke-opacity="${fmt(0.075 * scale)}" stroke-width="1"/>
      <line x1="620" y1="-40" x2="1180" y2="940" stroke="#fdba74" stroke-opacity="${fmt(0.065 * scale)}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n5)" opacity="${fmt(0.028 * scale)}"/>
  </svg>`;
}

/**
 * 6. Topographic Isolines (evergreen)
 * Calm botanical contour ridges in muted emerald strokes & subtle mist grain.
 */
function buildEvergreenSvg(scale: number): string {
  const s1 = fmt(0.13 * scale);
  const s2 = fmt(0.095 * scale);
  const s3 = fmt(0.065 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <filter id="n6"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <g fill="none" stroke-linecap="round">
      <path d="M -100 180 C 120 120, 290 260, 480 180 C 660 105, 780 -20, 960 -50" stroke="#6ee7b7" stroke-opacity="${s1}" stroke-width="1.3"/>
      <path d="M -100 250 C 150 185, 320 335, 530 245 C 720 165, 860 35, 1080 -40" stroke="#34d399" stroke-opacity="${s2}" stroke-width="1.2"/>
      <path d="M -100 325 C 190 260, 360 415, 595 315 C 795 230, 955 95, 1210 -30" stroke="#a7f3d0" stroke-opacity="${s3}" stroke-width="1"/>
      <path d="M -100 410 C 230 345, 415 505, 670 390 C 885 295, 1055 160, 1340 -20" stroke="#34d399" stroke-opacity="${s3}" stroke-width="1"/>
      <path d="M 620 960 C 780 780, 960 820, 1140 660 C 1300 520, 1460 560, 1680 420" stroke="#6ee7b7" stroke-opacity="${s1}" stroke-width="1.3"/>
      <path d="M 740 960 C 890 805, 1060 845, 1225 700 C 1375 568, 1510 610, 1680 490" stroke="#34d399" stroke-opacity="${s2}" stroke-width="1.2"/>
      <path d="M 870 960 C 1005 830, 1160 870, 1310 745 C 1445 632, 1560 665, 1680 565" stroke="#a7f3d0" stroke-opacity="${s3}" stroke-width="1"/>
      <ellipse cx="260" cy="680" rx="220" ry="125" transform="rotate(-14 260 680)" stroke="#34d399" stroke-opacity="${s3}" stroke-width="1"/>
      <ellipse cx="260" cy="680" rx="155" ry="82" transform="rotate(-14 260 680)" stroke="#6ee7b7" stroke-opacity="${s2}" stroke-width="1.1"/>
      <ellipse cx="260" cy="680" rx="90" ry="44" transform="rotate(-14 260 680)" stroke="#a7f3d0" stroke-opacity="${s1}" stroke-width="1.2"/>
    </g>
    <rect width="1600" height="900" filter="url(#n6)" opacity="${fmt(0.025 * scale)}"/>
  </svg>`;
}

/**
 * 7. Subtle Orbital Geometry & Nodes (midnight-indigo)
 * Celestial concentric ellipses & delicate anchor coordinate nodes.
 */
function buildMidnightIndigoSvg(scale: number): string {
  const s1 = fmt(0.13 * scale);
  const s2 = fmt(0.085 * scale);
  const d1 = fmt(0.24 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <filter id="n7"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <g fill="none">
      <circle cx="1160" cy="360" r="210" stroke="#a5b4fc" stroke-opacity="${s1}" stroke-width="1.1"/>
      <circle cx="1160" cy="360" r="350" stroke="#818cf8" stroke-opacity="${s2}" stroke-width="1" stroke-dasharray="5 9"/>
      <circle cx="1160" cy="360" r="510" stroke="#6366f1" stroke-opacity="${s2}" stroke-width="1"/>
      <ellipse cx="820" cy="460" rx="680" ry="260" transform="rotate(-18 820 460)" stroke="#a5b4fc" stroke-opacity="${s2}" stroke-width="1.1"/>
      <ellipse cx="760" cy="490" rx="520" ry="185" transform="rotate(11 760 490)" stroke="#38bdf8" stroke-opacity="${fmt(0.075 * scale)}" stroke-width="1"/>
    </g>
    <g fill="#c7d2fe">
      <circle cx="950" cy="360" r="3" fill-opacity="${d1}"/>
      <circle cx="1370" cy="360" r="2.2" fill-opacity="${d1}"/>
      <circle cx="1012" cy="185" r="2.5" fill-opacity="${d1}"/>
      <circle cx="315" cy="595" r="3.2" fill="#38bdf8" fill-opacity="${d1}"/>
      <circle cx="1160" cy="360" r="4" fill="#818cf8" fill-opacity="${fmt(0.18 * scale)}"/>
    </g>
    <rect width="1600" height="900" filter="url(#n7)" opacity="${fmt(0.025 * scale)}"/>
  </svg>`;
}

/**
 * 8. Minimalist Layered Dunes (warm-paper)
 * Warm desert horizon contours with subtle terracotta/sand paper texture.
 */
function buildWarmPaperSvg(scale: number): string {
  const f1 = fmt(0.07 * scale);
  const f2 = fmt(0.095 * scale);
  const st1 = fmt(0.13 * scale);
  const st2 = fmt(0.085 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient id="dn1" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#c85a32" stop-opacity="${f1}"/>
        <stop offset="100%" stop-color="#e6d7c3" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="dn2" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="#b45309" stop-opacity="${f2}"/>
        <stop offset="100%" stop-color="#efe6d5" stop-opacity="0"/>
      </linearGradient>
      <filter id="n8"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <path d="M -40 530 Q 340 440, 760 515 T 1640 470 L 1640 940 L -40 940 Z" fill="url(#dn1)"/>
    <path d="M -40 650 Q 430 570, 880 655 T 1640 615 L 1640 940 L -40 940 Z" fill="url(#dn2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -40 530 Q 340 440, 760 515 T 1640 470" stroke="#9a3412" stroke-opacity="${st1}" stroke-width="1.3"/>
      <path d="M -40 650 Q 430 570, 880 655 T 1640 615" stroke="#78350f" stroke-opacity="${st2}" stroke-width="1.1"/>
      <path d="M -40 770 Q 490 715, 980 780 T 1640 750" stroke="#fffcf5" stroke-opacity="${fmt(0.32 * scale)}" stroke-width="1.5"/>
    </g>
    <rect width="1600" height="900" filter="url(#n8)" opacity="${fmt(0.032 * scale)}"/>
  </svg>`;
}

/**
 * 9. Brushed Anodized Metal / Graphite (graphite-mono)
 * Fine horizontal anodized micro-grooves with a soft diagonal metallic specular sheen.
 */
function buildGraphiteMonoSvg(scale: number): string {
  const grooveOp = fmt(0.065 * scale);
  const sheenOp = fmt(0.085 * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <pattern id="br" width="160" height="8" patternUnits="userSpaceOnUse">
        <line x1="0" y1="2" x2="160" y2="2" stroke="#ffffff" stroke-opacity="${grooveOp}" stroke-width="0.6"/>
        <line x1="0" y1="6" x2="160" y2="6" stroke="#000000" stroke-opacity="${fmt(0.11 * scale)}" stroke-width="0.6"/>
      </pattern>
      <linearGradient id="sh" x1="15%" y1="0%" x2="85%" y2="100%">
        <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
        <stop offset="46%" stop-color="#ffffff" stop-opacity="${sheenOp}"/>
        <stop offset="56%" stop-color="#e4e4e7" stop-opacity="${fmt(0.04 * scale)}"/>
        <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
      </linearGradient>
      <filter id="n9"><feTurbulence type="fractalNoise" baseFrequency="0.9 0.15" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <rect width="1600" height="900" fill="url(#br)"/>
    <rect width="1600" height="900" fill="url(#sh)"/>
    <line x1="-100" y1="740" x2="1700" y2="140" stroke="#ffffff" stroke-opacity="${fmt(0.06 * scale)}" stroke-width="1"/>
    <rect width="1600" height="900" filter="url(#n9)" opacity="${fmt(0.032 * scale)}"/>
  </svg>`;
}

/**
 * 10. Diffused Mist & Watercolor Abstraction (auto)
 * Soft diffused atmospheric clouds & delicate contours tuned to light or dark system contrast.
 */
function buildAutoMistSvg(scale: number, contrast: 'light' | 'dark'): string {
  const c1 = contrast === 'light' ? '#38bdf8' : '#60a5fa';
  const c2 = contrast === 'light' ? '#818cf8' : '#a78bfa';
  const line = contrast === 'light' ? '#0f172a' : '#e2e8f0';
  const op1 = fmt((contrast === 'light' ? 0.12 : 0.11) * scale);
  const op2 = fmt((contrast === 'light' ? 0.10 : 0.09) * scale);
  const lineOp = fmt((contrast === 'light' ? 0.06 : 0.08) * scale);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
    <defs>
      <radialGradient id="ms1" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c1}" stop-opacity="${op1}"/>
        <stop offset="62%" stop-color="${c1}" stop-opacity="${fmt(0.035 * scale)}"/>
        <stop offset="100%" stop-color="${c1}" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="ms2" cx="50%" cy="50%" r="50%">
        <stop offset="0%" stop-color="${c2}" stop-opacity="${op2}"/>
        <stop offset="65%" stop-color="${c2}" stop-opacity="${fmt(0.03 * scale)}"/>
        <stop offset="100%" stop-color="${c2}" stop-opacity="0"/>
      </radialGradient>
      <filter id="n10"><feTurbulence type="fractalNoise" baseFrequency="0.74" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
    </defs>
    <ellipse cx="420" cy="310" rx="520" ry="340" fill="url(#ms1)"/>
    <ellipse cx="1180" cy="590" rx="540" ry="360" fill="url(#ms2)"/>
    <g fill="none" stroke-linecap="round">
      <path d="M -80 610 C 310 490, 690 710, 1080 540 C 1320 435, 1490 480, 1680 410" stroke="${line}" stroke-opacity="${lineOp}" stroke-width="1.2"/>
      <path d="M -80 260 C 280 350, 620 180, 1020 290 C 1280 360, 1480 260, 1680 210" stroke="${line}" stroke-opacity="${fmt((contrast === 'light' ? 0.045 : 0.06) * scale)}" stroke-width="1"/>
    </g>
    <rect width="1600" height="900" filter="url(#n10)" opacity="${fmt(0.028 * scale)}"/>
  </svg>`;
}

/**
 * Resolve which abstract vector motif corresponds to a theme ID or wallpaper preset ID.
 */
export function resolveAbstractThemeId(params: {
  themeId: AbstractThemeId;
  wallpaperId: string;
  syncWallpaperWithTheme: boolean;
}): AbstractThemeId {
  if (params.syncWallpaperWithTheme) {
    return params.themeId;
  }
  return WALLPAPER_TO_ABSTRACT_ID[params.wallpaperId] ?? params.themeId;
}

/**
 * Generate the CSS `url("data:image/svg+xml,...")` layer for any of the 10 themes
 * at `'soft'` or `'vivid'` intensity, or `null` when intensity is `'off'`.
 */
export function buildAbstractPatternCssLayer(params: {
  abstractId: AbstractThemeId;
  contrast: 'light' | 'dark';
  intensity: AbstractTextureIntensity;
}): string | null {
  const scale = resolveOpacityScale(params.intensity);
  if (scale <= 0) return null;

  let svg: string;
  switch (params.abstractId) {
    case 'macos-light':
      svg = buildMacosLightSvg(scale);
      break;
    case 'macos-dark':
      svg = buildMacosDarkSvg(scale);
      break;
    case 'amoled-obsidian':
      svg = buildAmoledObsidianSvg(scale);
      break;
    case 'nordic-frost':
      svg = buildNordicFrostSvg(scale);
      break;
    case 'sonoma-dusk':
      svg = buildSonomaDuskSvg(scale);
      break;
    case 'evergreen':
      svg = buildEvergreenSvg(scale);
      break;
    case 'midnight-indigo':
      svg = buildMidnightIndigoSvg(scale);
      break;
    case 'warm-paper':
      svg = buildWarmPaperSvg(scale);
      break;
    case 'graphite-mono':
      svg = buildGraphiteMonoSvg(scale);
      break;
    case 'auto':
    default:
      svg = buildAutoMistSvg(scale, params.contrast);
      break;
  }

  return encodeSvgCssUrl(svg);
}

/**
 * Compose full `backgroundImage` string layering the SVG texture above the base gradient
 * (or pure gradient when texture is `'off'`).
 */
export function composeWallpaperBackgroundImage(params: {
  baseGradient: string;
  abstractId: AbstractThemeId;
  contrast: 'light' | 'dark';
  intensity: AbstractTextureIntensity;
}): string {
  const svgLayer = buildAbstractPatternCssLayer({
    abstractId: params.abstractId,
    contrast: params.contrast,
    intensity: params.intensity,
  });
  if (!svgLayer) {
    return params.baseGradient;
  }
  return `${svgLayer}, ${params.baseGradient}`;
}
