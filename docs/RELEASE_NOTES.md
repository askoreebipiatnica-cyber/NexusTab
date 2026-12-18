# Nexus Tab v1.3.1 — Release Notes

---

## 🇷🇺 Русский

### Что нового и исправлено в v1.3.1

#### Интерфейс и удобство
- **Закреплённая строка поиска и часы под ней:** строка поиска теперь надёжно зафиксирована в верхней части экрана по центру, а дата и время всегда располагаются строго под ней. Убраны случайное перетаскивание на плитки, лишний маркер захвата и кнопка сброса позиции в настройках. На узких экранах блок поиска и часов аккуратно переносится на отдельную линию без наложений. Поиск и часы по-прежнему можно независимо включать или выключать в настройках.
- **Сохранение иконок при поиске:** при вводе текста в строку поиска плитки закладок на главном экране больше не исчезают — результаты поиска по закладкам, открытым вкладкам и поисковикам отображаются в выпадающем списке поверх страницы.
- **Установка без командной строки из кнопки `Code → Download ZIP`:** готовая сборка расширения включена прямо в репозиторий, поэтому теперь установить Nexus Tab можно сразу после распаковки архива `NexusTab-main.zip` (или готового архива `nexus-tab-v1.3.1.zip` из раздела Releases) — без Node.js и терминала.

#### Исправления ошибок и безопасность
- **Конвертер валют:** исправлена кросс-конвертация между произвольными валютами и добавлены таймауты сетевых запросов, чтобы виджет не зависал при медленном соединении.
- **Исключение «Корзины» из поиска:** удалённые закладки, перемещённые в Корзину, больше не попадают в поисковую выдачу.
- **Стабильность виджета погоды:** добавлены таймауты для запросов геокодирования городов.
- **Усиление безопасности и приватности:** добавлена строгая проверка `sender.id` в фоновом сервис-воркере, удалены неиспользуемые сетевые разрешения из манифеста, подтверждено полное отсутствие встроенных API-ключей и телеметрии.

### Установка / Обновление
1. Скачайте **`nexus-tab-v1.3.1.zip`** из раздела **Assets** ниже (или нажмите **Code → Download ZIP** на главной странице репозитория).
2. Распакуйте архив в удобную папку.
3. Откройте `chrome://extensions`, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите распакованную папку (при обновлении поверх старой версии просто замените файлы и нажмите кнопку обновления расширения).

---

## 🇬🇧 English

### What's New & Fixed in v1.3.1

#### UX & Layout
- **Pinned Search Bar with Date & Time Below:** the Search Bar is now permanently anchored at top-center with Date & Time cleanly fixed directly underneath. Removed accidental dragging over Speed Dial tiles, the drag grip handle, and the redundant reset-position button. On narrow or zoomed viewports, the Search Bar and Clock wrap cleanly onto their own row with zero overlap. Both remain independently toggleable in Settings.
- **Speed Dial Icons Stay Visible While Typing:** typing a query in the Search Bar no longer hides bookmark tiles on the main grid — instant matches across bookmarks, open tabs, and web search appear cleanly in the downward Spotlight dropdown.
- **Zero-CLI Install via `Code → Download ZIP`:** the compiled production extension bundle is now packaged directly in the repository, so extracting either `NexusTab-main.zip` or `nexus-tab-v1.3.1.zip` from Releases loads immediately in `chrome://extensions` with no Node.js or terminal commands required.

#### Bug Fixes & Security Hardening
- **Currency Converter:** fixed cross-currency conversion math and added request timeouts to prevent hanging on slow networks.
- **Trash Exclusion in Search:** soft-deleted bookmarks inside the Trash workspace no longer appear in Spotlight search results.
- **Weather Geocoding Reliability:** added explicit request timeouts for city geocoding lookups.
- **Security & Privacy Audit:** enforced strict `sender.id` validation in background message handlers, removed unused optional host permissions, and verified zero hardcoded API keys or telemetry.

### Install / Update
1. Download **`nexus-tab-v1.3.1.zip`** from **Assets** below (or click **Code → Download ZIP** on the repository homepage).
2. Extract the archive to a folder.
3. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder (when updating, replace the folder contents and click the reload button on the extension card).
