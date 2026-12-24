# Nexus Tab v1.4.0 — Release Notes

---

## 🇷🇺 Русский

### Что нового и исправлено в v1.4.0

#### Новые функции
- **Память открытых вкладок (восстановление после сбоя или случайного закрытия):** Nexus Tab автоматически сохраняет снимок открытых обычных вкладок. Если браузер закрыли случайно, он завершился сбоем или отключилось питание, при следующем запуске появится аккуратное окно **«Восстановить ранее открытые вкладки?»** с количеством сохранённых вкладок, раскрываемым списком для предпросмотра и кнопками **«Да»** / **«Нет»**.
- **Приватность и управление в настройках:** вкладки в режиме инкогнито, служебные страницы браузера и дубликаты не сохраняются; уже открытые вкладки не открываются повторно. Функцию можно в любой момент отключить в настройках на вкладке **«Закладки и поиск»** (включена по умолчанию). Добавлен перевод на все 7 языков интерфейса.

#### Исправления
- **Точная фиксация виджета Погоды (и остальных виджетов):** устранено смещение виджетов после открытия и закрытия боковой панели браузера. Временная адаптация под узкий экран больше не перезаписывает сохранённые вручную координаты, а позиция теперь привязывается к ближайшим краям экрана и возвращается на прежнее место пиксель в пиксель.

### Установка / Обновление
1. Скачайте **`nexus-tab-v1.4.0.zip`** из раздела **Assets** ниже (или нажмите **Code → Download ZIP** на главной странице репозитория).
2. Распакуйте архив в удобную папку.
3. Откройте `chrome://extensions`, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите распакованную папку (при обновлении поверх старой версии просто замените файлы и нажмите кнопку обновления расширения).

---

## 🇬🇧 English

### What's New & Fixed in v1.4.0

#### New Features
- **Open-Tab Session Memory (Crash & Accidental-Close Recovery):** Nexus Tab continuously snapshots open regular `http`/`https` tabs. After an accidental browser close, crash, or power loss, the next launch shows a clean **"Restore previously open tabs?"** prompt with the tab count, an expandable preview list, and **Yes** / **No** actions.
- **Privacy Controls & Settings Toggle:** Incognito tabs, browser system pages, and duplicate URLs are never saved, and already-open tabs are skipped on restore. The feature is enabled by default and can be toggled anytime in **Settings → Bookmarks & Search**, with full localization across all 7 UI languages.

#### Fixes
- **Exact Weather & Widget Pinning Across Side-Panel Resize:** fixed widgets drifting after opening and closing a browser side panel. Temporary narrow-viewport clamping and collision nudges no longer overwrite saved manual positions; widgets now anchor to their nearest viewport edges and return pixel-for-pixel to where you placed them.

### Install / Update
1. Download **`nexus-tab-v1.4.0.zip`** from **Assets** below (or click **Code → Download ZIP** on the repository homepage).
2. Extract the archive to a folder.
3. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select the extracted folder (when updating, replace the folder contents and click the reload button on the extension card).
