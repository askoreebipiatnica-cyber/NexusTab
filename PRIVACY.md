# Privacy Policy & Network Disclosure — Nexus Tab

Last updated for release **v1.7.0**.

Nexus Tab is built with a **local-first, account-free architecture**: your bookmarks, workspaces, notes, PIN-encrypted spaces (`PBKDF2` + `AES-256-GCM`), custom wallpapers, and messenger dock live strictly inside your browser (`localStorage` / `chrome.storage`) or inside local backup files you explicitly pick.

**Nexus Tab does not use accounts, cloud databases, advertising SDKs, analytics, or telemetry trackers.**

However, when optional widgets or online features are enabled or triggered by you, the extension performs direct network requests strictly to the services required for those features.

---

## Complete Table of Outbound Network Requests

| Component / File | Host / Endpoint | Data Sent | When It Runs & Purpose |
| :--- | :--- | :--- | :--- |
| **Search Bar** (`src/state/domain.ts`, `SearchBar.tsx`) | `google.com`, `ya.ru`, `duckduckgo.com`, `bing.com`, `perplexity.ai` | Search query text you type | **Only when you submit a web search** (press Enter or click search action) |
| **Favicon Loader — Local First** (`src/utils/favicon.ts`, `SiteFavicon.tsx`) | `chrome-extension://<id>/_favicon/` (Chromium MV3 local API) | Local browser cache lookup only (no network) | **First priority** in the Chrome extension runtime for sites in Speed Dial & Dock when Strict Offline Mode is off |
| **Favicon Loader — Network Fallbacks** (`src/utils/favicon.ts`) | `www.google.com/s2/favicons`, `icons.duckduckgo.com/ip3/`, and bookmark origin `https://<domain>/apple-touch-icon.png`, `/favicon.ico` | Bookmark domain name (never private/localhost IPs; never sent in Strict Offline Mode) | Only for non-local bookmark domains when custom icon, local cache, and Chrome's `_favicon` cache do not return a usable icon |
| **Weather Widget** (`src/services/weatherProviders.ts`) | `api.met.no`, `api.open-meteo.com`, `wttr.in` | Latitude & longitude coordinates of selected city (no personal IDs) | Only when Weather widget is enabled and Strict Offline Mode is off (20-minute TTL cache) |
| **City Search & Geolocation Lookup** (`src/services/geocoding.ts`) | `geocoding-api.open-meteo.com`, `nominatim.openstreetmap.org` | City search query or browser geolocation coordinates + UI language | Only when manually searching a city or triggering auto-location in Weather settings |
| **Currency & Crypto Widget** (`src/widgets/CurrencyWidget.tsx`) | `open.er-api.com`, `api.coingecko.com` | Base currency code and selected target currency codes | Only when Currency widget is enabled and Strict Offline Mode is off (10-minute TTL cache) |
| **Nexus Radio Catalog & Audio** (`src/services/radioBrowser.ts`, `src/offscreen/radioAudio.ts`) | `all.api.radio-browser.info`, `*.api.radio-browser.info`, plus the selected station's media stream URL | Country code, genre/name filter, or audio stream request (`credentials: 'omit'`) | Only when Nexus Radio is opened, catalog is refreshed, or a station is played. Background click-beacon (`/json/url/{uuid}`) is **disabled by default**. |
| **Nexus Radio Station Logos** (`src/services/radioLogoEngine.ts` — `F-09`) | Official radio station homepage & logo image domains returned by Radio Browser | HTTP GET HTML/image probe (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`) for the station homepage URL / favicon path | Only when Radio Browser station entries are displayed/resolved and Strict Offline Mode is off |
| **VideoLoader Downloader** (`src/background/videoLoaderController.ts`) | User-pasted media site hosts (`tiktok.com`, `instagram.com`, `youtube.com`, `suno.com`, `vimeo.com`, `x.com`, `twitter.com`, `vk.com` & CDNs) | Target video URL only (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`) | **Strictly on user Download click** after explicit optional host permission grant |
| **VideoLoader Local Helper** (`src/background/videoLoaderController.ts`) | `http://127.0.0.1:8765/*` | Video URL sent to user's own local helper process on `127.0.0.1` | Only on explicit user Download click when optional localhost host permission is granted and helper is running |
| **Local DPI Proxy Switch** (`src/platform/proxyAdapter.ts`) | `127.0.0.1:<port>` (SOCKS5 / HTTP) | No external server! Configures `chrome.proxy.settings` strictly to `127.0.0.1` | Only after explicit optional `proxy` permission grant and user click on the `DPI` capsule |
| **GitHub Update Checker** (`src/services/updateChecker.ts`) | `api.github.com/repos/askoreebipiatnica-cyber/NexusTab/releases/latest`, `github.com` | Standard anonymous HTTPS GET (`credentials: 'omit'`, `referrerPolicy: 'no-referrer'`) | Checks release metadata max once per 24 hours unless Strict Offline Mode is enabled; clicking Download opens GitHub Releases |

---

## Strict Offline Mode

Enabling **Settings → Data & Backup → Strict Offline Mode** blocks **all** external requests at the service layer:
- Remote favicon providers (`google`, `ddg`, origin probes) and `_favicon` requests are skipped — only custom uploaded icons, session cache, and local monograms render.
- Weather, Geocoding, Currency, Radio API, Radio Logos, and GitHub update checks immediately refuse outbound network calls.

---

## Security & Browser Permissions

- **Content Security Policy:** `script-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self';` — zero remote scripts, zero `eval()`.
- **Minimal Required Permissions:** `storage`, `unlimitedStorage`, `tabs`, `favicon`, `offscreen`.
- **Optional Permissions (requested only on explicit user action):** `bookmarks`, `downloads`, `proxy`, `scripting`, and VideoLoader media origins.
- **Credentials & Referrers:** External metadata/scraping fetches explicitly enforce `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`.

---

## Platform & Extension Store Policy Notice

Nexus Tab includes an **optional** GitHub-edition **VideoLoader** feature with optional host permissions for third-party video platforms (`youtube.com`, `youtu.be`, `googlevideo.com`, `tiktok.com`, `instagram.com`, etc.) as well as a local `127.0.0.1` DPI proxy toggle.

Because **Chrome Web Store** and **Microsoft Edge Add-ons** policies prohibit extensions that download streams from YouTube, this repository and its GitHub Releases are distributed **strictly for manual / GitHub installation (`Load unpacked`)**, not for Chrome Web Store or Edge Add-ons submission.
