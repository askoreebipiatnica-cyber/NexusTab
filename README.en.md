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
    <img src="https://img.shields.io/badge/Manifest-V3-2563EB?style=flat-square" alt="Manifest V3" />
    <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square" alt="TypeScript" />
    <img src="https://img.shields.io/badge/React-19-087EA4?style=flat-square" alt="React" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-v4-06B6D4?style=flat-square" alt="Tailwind CSS" />
    <img src="https://img.shields.io/badge/Languages-7-059669?style=flat-square" alt="7 Languages" />
    <img src="https://img.shields.io/badge/Privacy-100%25%20Local%20%2F%20No%20Telemetry-16A34A?style=flat-square" alt="100% Local / No Telemetry" />
    <img src="https://img.shields.io/badge/License-MIT-4B5563?style=flat-square" alt="License: MIT" />
  </p>
</div>

---

<div align="center">

![Nexus Tab Preview](./docs/preview.png)

</div>

---

## Core Features

- **Visual Bookmarks & Workspaces:** borderless rounded icons, automatic site logo fetching with custom image upload, drag-to-group folders, workspace tabs, and instant search/filtering across bookmarks and open tabs.
- **Bottom Messenger Dock:** animated quick-access dock (WhatsApp, WeChat, Telegram, MAX, plus custom web apps) with a built-in editor for icon source, tile backdrop color, SVG symbol tint, and item order.
- **Smart Tab Management:** switch to an already open messenger or bookmark tab instead of spawning duplicates, browse and deduplicate open or recently closed tabs in the side drawer, and save the current page in one click from the toolbar `Popup`.
- **Collision-Aware Widgets:** translucent multi-provider weather widget with city search and geolocation, keyboard-ready calculator with history, local scratchpad notes, and currency converter — freely draggable without overlapping each other, the search bar, or corner controls.
- **10 Themes & Adaptive Wallpapers:** instant interface-wide switching across light, dark, high-contrast, and system-matched themes, plus custom wallpaper upload with two-layer fit rendering that keeps the entire image uncropped.
- **Local DPI Switch (`127.0.0.1`):** bottom-right quick toggle routing browser traffic to a local SOCKS5/HTTP port of a DPI-bypass utility running on the user's machine.
- **Account-Free Privacy & Migration:** zero embedded API keys, zero telemetry, strict offline mode blocking background network calls, automatic disk file backups, browser-profile settings sync, and a migration wizard importing `.html` bookmarks, `.json` exports, and the browser's bookmark tree.

---

## Stack & Languages

- **Stack:** TypeScript, React, Vite, Tailwind CSS, WebExtensions Manifest V3.
- **UI Languages (7):** Русский (`RU`), English (`EN`), 简体中文 (`ZH`), Deutsch (`DE`), Español (`ES`), Français (`FR`), 日本語 (`JA`) with automatic browser locale detection and instant switching in settings.

---

## Build & Install from Source

1. Clone the repository and enter the project directory:
   ```bash
   git clone https://github.com/YOUR_USERNAME/nexus-tab.git
   cd nexus-tab
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Build the production extension bundle:
   ```bash
   npm run build
   ```
4. Open the extensions management page (`chrome://extensions`) in a Chromium-based browser, enable **Developer mode**, click **Load unpacked**, and select the generated `dist/` folder.

---

## Support the Project

If **Nexus Tab** is useful in your daily workflow, you can support further development:

[![CloudTips](https://img.shields.io/badge/CloudTips-Support_Project_(RU)-10B981?style=for-the-badge)](https://pay.cloudtips.ru/p/c4c96973)
