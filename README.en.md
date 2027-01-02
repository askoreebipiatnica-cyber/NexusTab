<p align="center">
  <img src="./docs/social-preview.svg" alt="Nexus Tab" width="100%" />
</p>

<div align="center">
  <p>
    <a href="README.md">Русский</a> | <a href="README.en.md">English</a>
  </p>
  <p>
    Local new-tab start page extension for Chromium-based browsers featuring visual bookmarks, collision-aware widgets, and a web messenger dock.
  </p>
  <p>
    <a href="https://github.com/askoreebipiatnica-cyber/NexusTab/releases/latest"><img src="https://img.shields.io/badge/Release-v1.7.0-0EA5E9?style=flat-square" alt="Release v1.7.0" /></a>
    <img src="https://img.shields.io/badge/Manifest-V3-2563EB?style=flat-square" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square" alt="React" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Languages-7-059669?style=flat-square" alt="7 Languages" />
    <img src="https://img.shields.io/badge/Privacy-Local--First_%2F_No_Analytics-16A34A?style=flat-square" alt="Local-First / No Analytics" />
    <img src="https://img.shields.io/badge/License-MIT-4B5563?style=flat-square" alt="License: MIT" />
  </p>
</div>

---

<div align="center">

![Nexus Tab Preview](./docs/preview.png)

</div>

---

## Core Features

- **Visual Bookmarks, Workspaces & Live Drag & Drop:** borderless site icons (prioritizing Chrome's local `_favicon` cache with optional network HD fallbacks and custom image upload), drag-to-group folders, pointer reordering for tiles and workspace tabs, drag-to-tab moving, and soft-delete Trash recovery.
- **Pinned Search Bar & Clock:** permanently anchored at top-center with Date & Time directly underneath (never overlaps tiles and wraps cleanly on narrow screens); typing displays instant Spotlight matches across bookmarks, open tabs, and web search without hiding Speed Dial icons. Both can be toggled independently in Settings.
- **PIN-Protected Encrypted Workspaces (`Web Crypto API`):** optional per-workspace lock using `PBKDF2` (`210,000` iterations) + `AES-256-GCM` without storing the PIN on disk, featuring 10-minute idle auto-lock and delete protection.
- **Bottom Messenger Dock:** animated quick-access dock (WhatsApp, WeChat, Telegram, MAX, plus custom web apps) with a built-in editor for icon source, tile backdrop color, SVG symbol tint, and item order.
- **Smart Tab Management, Session Recovery & Global Switcher:** automatic recovery prompt ("Yes / No") for restoring open tabs after an accidental close, crash, or power loss (never saves Incognito tabs), switch to an already open tab instead of spawning duplicates, deduplicate open or recently closed tabs in the side drawer, jump across tabs via configurable global shortcuts (`Alt+Q` / `Alt+W`), and save the current page in one click from the toolbar `Popup`.
- **Collision-Aware, Edge-Pinned Widgets:** multi-provider weather widget with city search and geolocation, keyboard-ready calculator with history, local notes, and currency converter — freely draggable without overlapping each other and anchored to viewport edges so they stay pinned after opening/closing a browser side panel.
- **10 Themes with Abstract Textures & Zero-Flash Boot:** instant palette switching, unique offline SVG patterns per theme with intensity controls, pure solid background mode, uncropped two-layer custom wallpapers, and instant new-tab rendering with zero template flash.
- **Built-in Nexus Radio:** compact floating internet radio player beside the DPI button — worldwide countries via Radio Browser API (background click-beacon disabled by default), search & genre filters, cached station logos, favorites, 96-hour background catalog refresh, and continuous playback across Nexus Tab tabs (MV3 Offscreen Document).
- **Built-in VideoLoader Downloader:** compact `VIDEO` button on the bottom-left (opposite `RADIO`) with pinning in **Settings → Widgets** and free-drag positioning — one-click downloads from TikTok, Instagram, YouTube, Vimeo, X, VK, other video sites, and Suno tracks (triggered strictly on user action after granting optional host permissions). Automatically follows the extension's theme and accent palette, with a download folder picker and recent history.
- **Local DPI Switch (`127.0.0.1`):** bottom-right quick toggle (using optional `proxy` permission) routing browser traffic to a local SOCKS5/HTTP port of a DPI-bypass utility running on the user's machine.
- **Account-Free Privacy, Import & Updates:** zero accounts, analytics, or telemetry; all outbound hosts used by active features (weather, currency, radio, unvisited favicon fallbacks, VideoLoader, GitHub update checks) are documented in **[PRIVACY.md](./PRIVACY.md)** and blocked when Strict Offline Mode is enabled. Includes direct open-tab/bookmark import, `.html`/`.json` migration wizard, automatic disk backups, and browser-profile sync.

> **Distribution & Store Policy Notice (GitHub vs. Chrome Web Store / Edge Add-ons):**  
> Because this release includes optional **YouTube** download support inside VideoLoader and YouTube host permissions, this build is intended **strictly for manual GitHub installation (`Load unpacked`)**. Chrome Web Store and Microsoft Edge Add-ons policies prohibit extensions from downloading content from YouTube.

---

## Stack & Languages

- **Stack:** TypeScript, React, Vite, Tailwind CSS, WebExtensions Manifest V3.
- **UI Languages (7):** Русский (`RU`), English (`EN`), 简体中文 (`ZH`), Deutsch (`DE`), Español (`ES`), Français (`FR`), 日本語 (`JA`) with automatic browser locale detection and instant switching in settings.

---

## Quick Install (No Command Line)

Either option works directly out of the box:

1. **Via the Code button:** click **Code → Download ZIP**, extract `NexusTab-main.zip`, open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the **`extension`** subfolder inside `NexusTab-main` (select `extension/`, not the repository root).
2. **Via [Releases](https://github.com/askoreebipiatnica-cyber/NexusTab/releases):** download the ready-to-use `nexus-tab-*.zip` archive, extract it, and select the extracted folder in `chrome://extensions`.

---

## Build from Source (Developers)

1. Clone the repository and enter the project directory:
   ```bash
   git clone https://github.com/askoreebipiatnica-cyber/NexusTab.git
   cd NexusTab
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the production extension bundle:
   ```bash
   npm run build
   ```
4. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the generated `dist/` folder.

---

## Support the Project

If **Nexus Tab** is useful in your daily workflow, you can support further development:

[![CloudTips](https://img.shields.io/badge/CloudTips-Support_Project_(RU)-10B981?style=for-the-badge)](https://pay.cloudtips.ru/p/c4c96973)
