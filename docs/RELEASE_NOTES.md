# Nexus Tab v1.6.1 — Release Notes

---

## 🇷🇺 Русский

### Что нового в v1.6.1 — Исправление CORS в MV3, встроенный VideoLoader и обновлённый скриншот

- **Исправлена ошибка CORS в `chrome://extensions` → Ошибки (Radio Browser и внешние API):** явные HTTPS-домены API (включая `https://*.api.radio-browser.info/*`) перенесены из `optional_host_permissions` в `host_permissions` (без `<all_urls>`). Ранее `optional_host_permissions` нигде не запрашивались, из-за чего Chrome применял строгий CORS к запросам расширения.
- **Удалено нерабочее зеркало Radio Browser:** из резервного списка убран `nl1.api.radio-browser.info` (`502 Bad Gateway`).
- **Очищены заголовки запросов Radio Browser:** убраны лишние заголовки при простых GET-запросах, добавлены `credentials: 'omit'` и `referrerPolicy: 'no-referrer'`, а также 15-минутная пауза при сбое фонового обновления списка стран.
- **Новый встроенный модуль VideoLoader (видео и музыка Suno):**
  - Кнопка **`VIDEO`** размещена симметрично напротив **`RADIO`** (в левом нижнем углу) с закреплением позиции по умолчанию; настройка закрепления вынесена отдельной строкой в **Настройки → Виджеты** (при отключении кнопку можно перетащить в любое место экрана с сохранением координат).
  - Карточка с кольцевым индикатором прогресса (без счётчиков `fps` и оставшегося времени) автоматически подстраивается под тему и акцентный цвет расширения; под верхней левой иконкой расположена кнопка **«Настройки»** (`Папка для скачивания` с кнопкой выбора папки), а внизу — поле **`URL:`** с компактной подсказкой (`Вставьте ссылку` / `add url video`).
  - Поддерживаются **TikTok**, **Instagram**, **YouTube**, **Vimeo**, **X**, **VK**, прямые медиассылки и музыка **Suno**, а также опциональный локальный `yt-dlp`-помощник (`127.0.0.1:8765`).
  - **Исправлено сообщение «Скачивание доступно в установленном расширении» на новой вкладке Chrome/Edge/Yandex:** в сервис-воркере MV3 (`isAuthorizedExtensionPageSender`) теперь корректно разрешены запросы от страницы новой вкладки (`chrome-extension://<id>/index.html`, у которой в Chromium задан `sender.tab`), при этом любые сторонние сайты и content-скрипты по-прежнему строго заблокированы.
  - **Нативный выбор папки (Проводник Windows / Finder macOS / файловый менеджер Linux):** нажатие на кнопку **«Папка для скачивания»** открывает системный проводник через File System Access API (`showDirectoryPicker`, режим записи `readwrite`, стартовая папка «Загрузки»), сохраняет доступ к выбранной папке локально в IndexedDB и записывает скачанные видео и аудио напрямую в указанную пользователем папку (без диалога «Загрузить файлы на сайт»); для сайтов, блокирующих прямое чтение, используется системный диалог сохранения **«Сохранить как»**.
  - Переведено на все 7 языков интерфейса (`RU`, `EN`, `ZH`, `DE`, `ES`, `FR`, `JA`).
- **Безопасность и оптимизация:**
  - Чистые проверки URL вынесены в `src/utils/radioUrl.ts` (`offscreen.js` уменьшен до `5.1 KB`), проверки отправителя MV3 — в `src/background/senderAuth.ts`.
  - Добавлено разрешение `downloads` и только явные домены видеосервисов + `http://127.0.0.1/*` для опционального локального помощника (без `<all_urls>` и `*://*/*`).
  - В VideoLoader заблокированы опасные схемы, локальные/приватные IP, редиректы на внутренние адреса, обход каталогов (`..`, `%2e`, `%2f`, `C:`), зарезервированные имена файлов Windows и плейлисты `.m3u8`/`.mpd`; ограничены размеры HTML (2 МБ) и проверки заголовков (64 КБ); проверено отсутствие секретов и уязвимостей в зависимостях (`0 vulnerabilities`).
  - Проверка: **55/55** автотестов, статический скан безопасности, `tsc --noEmit`, сборка `dist/` + зеркало `extension/` и визуальное тестирование в Chromium (`1440×900`).
- **Обновлён скриншот** на главной странице репозитория (`docs/preview.png`) с актуальным интерфейсом `VIDEO` / `RADIO` / `DPI`.

### Установка / Обновление
1. Скачайте **`nexus-tab-v1.6.1.zip`** из раздела **Assets** ниже.
2. Распакуйте архив в удобную папку.
3. Откройте `chrome://extensions`, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите распакованную папку (при обновлении замените файлы и нажмите кнопку обновления расширения).

---

## 🇬🇧 English

### What's New in v1.6.1 — MV3 CORS Fix, Built-in VideoLoader & Refreshed Screenshot

- **Fixed CORS Error in `chrome://extensions` → Errors (Radio Browser & APIs):** moved explicit HTTPS API hosts (including `https://*.api.radio-browser.info/*`) from `optional_host_permissions` to `host_permissions` (still zero `<all_urls>`). Previously those optional host permissions were never requested, so Chrome enforced strict CORS on extension fetches.
- **Removed Dead Radio Browser Mirror:** dropped `nl1.api.radio-browser.info` (`502 Bad Gateway`) from fallback mirrors.
- **Cleaner Radio Browser Fetches:** removed redundant `Accept` header on simple GETs, added `credentials: 'omit'` and `referrerPolicy: 'no-referrer'`, and added a 15-minute cooldown after failed background country refreshes.
- **New Built-in VideoLoader Module (Video & Suno Audio):**
  - Compact **`VIDEO`** button placed symmetrically opposite **`RADIO`** (bottom-left), pinned by default; the pin toggle lives as a dedicated row in **Settings → Widgets** so you can unlock and drag it anywhere with persisted coordinates.
  - Circular progress ring card (no `fps` or time-left counters) that automatically follows the extension's active theme and accent palette, with a **Settings** button directly beneath the top-left media icon (download folder input with a folder picker button) and a bottom **`URL:`** bar (`add url video` / `Вставьте ссылку`).
  - Supports **TikTok**, **Instagram**, **YouTube**, **Vimeo**, **X**, **VK**, direct media URLs, **Suno** audio, and an optional local `yt-dlp` helper (`127.0.0.1:8765`).
  - **Fixed "Downloads are available inside the installed extension" error on the New Tab page:** the MV3 service worker sender check (`isAuthorizedExtensionPageSender`) now properly allows requests from our New Tab extension page (`chrome-extension://<id>/index.html`, which carries `sender.tab` in Chromium) while keeping content scripts on external origins strictly blocked.
  - **Native OS Folder Chooser (Windows Explorer / macOS Finder / Linux file manager):** clicking the **"Download folder"** button opens the system directory dialog via the File System Access API (`showDirectoryPicker` with `readwrite` mode, starting in Downloads), persists the exact directory handle locally in IndexedDB, and streams downloaded videos and audio straight into that chosen folder (zero misleading file-upload confirmation prompt); hosts blocking direct streaming automatically fall back to the native **Save As** dialog.
  - Localized across all 7 UI languages (`RU`, `EN`, `ZH`, `DE`, `ES`, `FR`, `JA`).
- **Security & Optimization:**
  - Extracted dependency-free URL validators into `src/utils/radioUrl.ts` (`offscreen.js` shrunk to `5.1 KB`) and MV3 sender verification into `src/background/senderAuth.ts`.
  - Added `downloads` permission with explicit video-service HTTPS hosts plus `http://127.0.0.1/*` for the optional local helper (zero `<all_urls>` or `*://*/*`).
  - Hardened VideoLoader against non-http schemes, loopback/private hosts, post-redirect jumps to internal addresses, path traversal (`..`, `%2e`, `%2f`, `C:`), reserved Windows filenames, and `.m3u8`/`.mpd` playlists; capped HTML reads (2 MB) and header probes (64 KB); verified zero secrets and `0` dependency vulnerabilities.
  - Verified with **55/55** unit tests, static security scan, `tsc --noEmit`, production `dist/` + `extension/` mirror build, and live Chromium checks (`1440×900`).
- **Updated Repository Screenshot:** refreshed `docs/preview.png` (`1440×900`) showing `VIDEO`, Messenger Dock, `RADIO`, and `DPI`.

### Install / Update
1. Download **`nexus-tab-v1.6.1.zip`** from **Assets** below.
2. Extract the archive to a folder.
3. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

---

## Previous Release — v1.6.0

## 🇷🇺 Русский

### Что нового в v1.6.0 — Smart Radio Logo Engine & Security Hardening

- **Умный движок логотипов радиостанций (Smart Radio Logo Engine):** многоуровневый поиск логотипов (`Radio Browser` → HTML-метаданные официального сайта → `apple-touch-icon` / `favicon.ico` → `og:image`), оценка качества изображений, приоритетная очередь загрузки (`playing` / `selected` / `visible` / `background`), ленивая подгрузка через `IntersectionObserver` и бинарный LRU-кэш в `IndexedDB` (до 100 МБ).
- **Тихая фильтрация недоступных станций:** нерабочие станции автоматически скрываются из списка (без всплывающего предупреждения) и повторно проверяются при обновлении каталога каждые 96 часов; избранные станции не удаляются.
- **Усиление безопасности (Security Hardening):**
  - Устранена потенциальная инъекция команд в `.github/workflows/release.yml` (передача тега через `env:`, строгая проверка формата, `npm ci`).
  - Ужесточена проверка отправителя сообщений MV3 между сервис-воркером, `offscreen.html` и content script `tabSwitcher.ts`, добавлена валидация `windowId`.
  - В модуле обновлений разрешены только доверенные домены GitHub; добавлена валидация имени репозитория.
  - В модуле радио заблокированы локальные/приватные/link-local/IPv6-внутренние адреса и URL с учётными данными; ограничен размер HTML домашних страниц (512 КБ) и отфильтрованы потенциально активные SVG; добавлен лимит размера импорта (10 МБ) и защита ключей `__proto__`/`constructor`/`prototype` в списке исключений.
  - Добавлен скрипт статической проверки безопасности `scripts/security-check.mjs` и расширены регрессионные тесты (53/53).

### Установка / Обновление
1. Скачайте **`nexus-tab-v1.6.0.zip`** из раздела **Assets** ниже.
2. Распакуйте архив в удобную папку.
3. Откройте `chrome://extensions`, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите распакованную папку (при обновлении замените файлы и нажмите кнопку обновления расширения).

---

## 🇬🇧 English

### What's New in v1.6.0 — Smart Radio Logo Engine & Security Hardening

- **Smart Radio Station Logo Engine:** multi-tier logo discovery (`Radio Browser` → official homepage HTML → `apple-touch-icon` / `favicon.ico` → `og:image`), image quality scoring, priority queue (`playing` / `selected` / `visible` / `background`), lazy loading via `IntersectionObserver`, and a 100 MB IndexedDB LRU binary cache.
- **Silent Unavailable-Station Filtering:** confirmed broken streams are silently omitted from the station list until the next 96-hour catalog refresh (no warning banner). Favorites remain untouched.
- **Security Hardening:**
  - Fixed shell command injection risk in `.github/workflows/release.yml` (`env:` variables, strict tag validation, `npm ci`).
  - Enforced strict MV3 message sender origin checks across the service worker, `offscreen.html`, and `tabSwitcher.ts` content script, plus integer `windowId` validation.
  - Restricted OTA update links to trusted GitHub hosts and validated `owner/repo` format.
  - Blocked loopback, private RFC1918, link-local, internal IPv6, and credentialed URLs across all radio pipelines; capped homepage HTML reads at 512 KB; rejected SVGs with active script/event markup; capped import file size at 10 MB; filtered prototype keys in the exclusion store.
  - Added `scripts/security-check.mjs` and expanded regression tests (53/53).

### Install / Update
1. Download **`nexus-tab-v1.6.0.zip`** from **Assets** below.
2. Extract the archive to a folder.
3. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

---

## Previous Release — v1.5.0

## 🇷🇺 Русский

### Что нового в v1.5.0 — Nexus Radio

- **Встроенный модуль интернет-радио (Nexus Radio):** компактная кнопка `RADIO` рядом с кнопкой `DPI` в правом нижнем углу открывает квадратный полупрозрачный плеер (`~290×334px`), не перекрывающий `DPI` и панель мессенджеров.
- **Весь мир через Radio Browser API:** динамический выбор зеркала API (`all.api.radio-browser.info` + резервные узлы), выбор любой страны мира с флагом и локализованным названием, поиск станций, фильтрация по жанрам, сортировка и постраничный просмотр.
- **Логотипы, избранное и громкость:** автоматическая загрузка и кэширование логотипов станций с запасной иконкой, сохранение избранных станций между запусками браузера, переключение предыдущей/следующей станции, регулировка громкости и быстрый mute.
- **Фоновое воспроизведение между вкладками Nexus Tab:** на базе MV3 Offscreen Document (`AUDIO_PLAYBACK`) с автоматической остановкой и закрытием документа при закрытии последней вкладки Nexus Tab. Без автозапуска при открытии браузера.
- **Автообновление каталога каждые 96 часов и настройки:** кэш каталога сохраняется локально (при сбое сети старый кэш не теряется), настраиваемый интервал (`24/48/72/96/168 ч`), громкость по умолчанию, показ избранного и отключение модуля прямо в окне радио и в **Настройках → Виджеты**. Переведено на все 7 языков интерфейса.
- **Минимальные разрешения:** добавлено только `offscreen` и опциональное разрешение `https://*.api.radio-browser.info/*` (без `<all_urls>`).

### Установка / Обновление
1. Скачайте **`nexus-tab-v1.5.0-radio.zip`** из раздела **Assets** ниже.
2. Распакуйте архив в удобную папку.
3. Откройте `chrome://extensions`, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите распакованную папку (при обновлении поверх старой версии замените файлы и нажмите кнопку обновления расширения).

---

## 🇬🇧 English

### What's New in v1.5.0 — Nexus Radio

- **Built-in Internet Radio (Nexus Radio):** compact `RADIO` capsule placed immediately left of the `DPI` button opens a square glass player (`~290×334px`) without overlapping `DPI` or the Messenger Dock.
- **Worldwide Catalog via Radio Browser API:** live mirror discovery (`all.api.radio-browser.info` with fallback mirrors), country selector with flags and localized names, station search, genre pills, sorting, and incremental pagination.
- **Logos, Favorites & Controls:** automatic station logo loading/caching with clean fallback icon, persistent favorites across restarts, previous/next switching, mute, and volume slider.
- **Cross-Tab Playback (TAB Mode):** powered by an MV3 Offscreen Document (`AUDIO_PLAYBACK`) coordinated by the Service Worker — continues across Nexus Tab tabs and stops cleanly when the last Nexus Tab closes. No cold-open autoplay.
- **96-Hour Background Refresh & Settings:** local catalog cache preserves stale data if the API fails; configure default volume, auto-refresh, interval (`24/48/72/96/168h`), last country memory, favorites visibility, and module toggle inside Nexus Radio or **Settings → Widgets**. Localized across all 7 UI languages.
- **Minimal Permissions:** adds only `offscreen` and optional host permission `https://*.api.radio-browser.info/*` (no `<all_urls>`).

### Install / Update
1. Download **`nexus-tab-v1.5.0-radio.zip`** from **Assets** below.
2. Extract the archive to a folder.
3. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder.

---

## Previous Release — v1.4.0

### 🇷🇺 Русский
- **Память открытых вкладок:** восстановление случайно закрытых вкладок после сбоя или отключения питания с запросом «Да» / «Нет» (без сохранения инкогнито).
- **Точная фиксация виджета Погоды:** устранено смещение виджетов после открытия и закрытия боковой панели браузера.

### 🇬🇧 English
- **Open-Tab Session Memory:** crash and accidental-close recovery prompt (Yes / No) excluding Incognito tabs.
- **Exact Weather & Widget Pinning:** edge-anchored positioning stays pinned across browser side-panel resizes.
