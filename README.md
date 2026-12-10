<div align="center">
  <img src="public/icons/icon-128.png" alt="Nexus Tab" width="84" />
  <h1>Nexus Tab</h1>
  <p>
    Локальная стартовая страница новой вкладки для браузеров на базе Chromium с визуальными закладками, виджетами и нижней панелью мессенджеров.
  </p>
  <p>
    <a href="README.md">Русский</a> | <a href="README.en.md">English</a>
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
  <img src="./docs/demo.gif" alt="Nexus Tab Demo" width="860" />
  <p>
    <sub>Демонстрация интерфейса. Для замены заглушки запишите экран рабочего стола и сохраните файл по пути <code>./docs/demo.gif</code>.</sub>
  </p>
</div>

---

## Основные возможности

- **Визуальные закладки и пространства:** скруглённые иконки без рамок, автозагрузка логотипов сайтов и загрузка своих изображений, папки (создаются перетаскиванием одной плитки на другую), вкладки рабочих пространств и быстрый поиск с фильтрацией по закладкам и вкладкам.
- **Нижняя панель мессенджеров:** анимированный док быстрого доступа (WhatsApp, WeChat, Telegram, MAX и пользовательские веб-приложения) со встроенным редактором иконок, цветов подложки, цветов SVG-значков и порядка элементов.
- **Умная работа с вкладками:** переключение на уже открытую вкладку мессенджера или закладки вместо создания дублей, выдвижной менеджер открытых и недавно закрытых вкладок с удалением дубликатов, а также всплывающее окно (`Popup`) на панели инструментов для сохранения текущей страницы в один клик.
- **Виджеты с контролем коллизий:** прозрачный мульти-провайдерный виджет погоды с выбором города/геолокацией, калькулятор с историей, локальные заметки и конвертер валют — свободно перетаскиваются и автоматически не перекрывают друг друга, строку поиска и системные панели.
- **10 тем оформления и адаптивные обои:** мгновенное переключение всей цветовой системы интерфейса (светлые, тёмные, высококонтрастные и системная авто-тема) плюс загрузка пользовательских обоев с двухслойным вписыванием на экран без обрезки краёв.
- **Локальный переключатель DPI (`127.0.0.1`):** кнопка в правом нижнем углу для быстрого переключения браузера на локальный SOCKS5/HTTP-порт утилиты обхода блокировок, запущенной на компьютере пользователя.
- **Приватность и перенос данных без аккаунтов:** ноль API-ключей в коде, ноль телеметрии, автономный режим без фоновых сетевых запросов, автоматическое сохранение резервной копии в выбранный файл на диске, синхронизация настроек через профиль браузера и мастер импорта закладок из `.html`, `.json` и дерева закладок браузера.

---

## Технологии и языки

- **Стек:** TypeScript, React, Vite, Tailwind CSS, WebExtensions Manifest V3.
- **Языки интерфейса (7):** Русский (`RU`), English (`EN`), 简体中文 (`ZH`), Deutsch (`DE`), Español (`ES`), Français (`FR`), 日本語 (`JA`) с автоматическим определением языка браузера и переключением в настройках.

---

## Установка и сборка из исходников

1. Клонируйте репозиторий и перейдите в каталог проекта:
   ```bash
   git clone https://github.com/YOUR_USERNAME/nexus-tab.git
   cd nexus-tab
   ```
2. Установите зависимости:
   ```bash
   npm install
   ```
3. Соберите production-бандл расширения:
   ```bash
   npm run build
   ```
4. Откройте страницу управления расширениями (`chrome://extensions`) в браузере на базе Chromium, включите **Режим разработчика**, нажмите **Загрузить распакованное расширение** и выберите папку `dist/`.

---

## Поддержать проект

Если расширение оказалось полезным, вы можете поддержать разработку (замените плейсхолдеры ниже на свои ссылки):

<p>
  <a href="https://boosty.to/YOUR_USERNAME">
    <img src="https://img.shields.io/badge/Boosty-Support-F15F2C?style=for-the-badge" alt="Boosty" />
  </a>
  <a href="https://pay.cloudtips.ru/p/YOUR_ID">
    <img src="https://img.shields.io/badge/CloudTips_%2F_%D0%AEMoney-Support-10B981?style=for-the-badge" alt="CloudTips / ЮMoney" />
  </a>
</p>

<details>
  <summary>Crypto (TON / USDT)</summary>

- **TON:** `UQxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`
- **USDT (TRC20 / TON):** `Txxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`

</details>
