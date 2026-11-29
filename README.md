# Gift List

Сервис персональных вишлистов подарков (приложение для Android, iOS и браузера). Планирование ведётся по [BMAD Method](https://bmadcode.com/).

Для поручений агентам действуют [правила завершения задачи и обновления статусов](AGENTS.md#завершение-задачи-и-статусы). При настройке задания Grok Bot или передаче отдельной микрозадачи в OpenCode включите в поручение: «Прочитай корневой `AGENTS.md`. Перед передачей результата выполни раздел “Завершение задачи и статусы”».

## Структура репозитория

Монорепозиторий на npm workspaces (D-41, AD-26):

- `apps/web` — Next.js: сервер, `app/api/v1`, cron, серверные страницы, админка, Prisma, env.
- `apps/mobile` — приложение Expo SDK 58 для Android, iOS и браузера (Story 1.3: заглушки маршрутов, токены Forest Paper, Lora и Manrope).
- `packages/contracts` — `@gift-list/contracts`: zod-схемы конверта ответа (AD-12), gift card, коды ошибок и каталоги переводов (AD-27); без React, Prisma и env.

Все команды ниже запускаются из корня. Lock-файл один — корневой `package-lock.json`.

## Локальная разработка

### Требования

- Node.js 24.22.1+ (линия 24.x, как на Vercel)
- PostgreSQL 16+ (локально или managed, например Neon)

### uv

`uv` — быстрый менеджер пакетов и окружений Python ([документация Astral](https://docs.astral.sh/uv/)). Приложение Gift List на Python не зависит: сервер на Next.js, клиент на Expo. `uv` нужен только скриптам и воркфлоу BMAD — навыки вызывают `uv run` для `_bmad/scripts/` и скриптов в `.claude/skills/`.

Локально:

- macOS и Linux: `curl -LsSf https://astral.sh/uv/install.sh | sh`
- Windows (PowerShell): `powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"`
- либо через пакетный менеджер: `brew install uv` (macOS), `winget install --id=astral-sh.uv -e` (Windows)

Облачные агенты Cursor ставят `uv` сами. `.cursor/environment.json` запускает `.cursor/install.sh`: тот же `npm ci`, что в CI (Node.js 24), и установка `uv`. Скрипт делает симлинки в `/usr/local/bin`, потому что неинтерактивный login-shell не видит `~/.local/bin`. Если `sudo` нет, скрипт не падает и добавляет `~/.local/bin` в PATH login-shell.

### Установка

```bash
npm install
cp apps/web/.env.example apps/web/.env
# Отредактируйте DATABASE_URL, BETTER_AUTH_SECRET, BETTER_AUTH_URL в apps/web/.env
# Для входа из Expo Go или dev client раскомментируйте AUTH_DEV_TRUSTED_ORIGINS (только для разработки)
# Для Expo web (npm run web) добавьте в него http-origin Metro, например http://localhost:8081: он же получит CORS на /api/v1
# Лимиты входа, регистрации и сброса пароля: AUTH_RATE_LIMIT_MAX и AUTH_RATE_LIMIT_WINDOW_SECONDS (по умолчанию 5 за 3600 с; в проде не меняйте)
```

`npm install` ставит все workspaces и запускает `prisma generate` в `apps/web`. Новую зависимость ставьте в нужный workspace: `npm install <pkg> -w @gift-list/web`.

### Запуск dev-сервера

```bash
npm run dev
```

Откройте [http://localhost:3000](http://localhost:3000). После сборки Next отдаёт веб-сборку приложения на `/` и `/login`; свои пути (`/api`, `/l`, `/i`, `/unsubscribe`, `/admin`, `/.well-known`) остаются у Next. Пока `apps/web/public/spa-index.html` нет, эти адреса не из чего отдать — файл появляется при `npm run build`.

Приложение Expo (Metro) отдельно от сервера Next:

```bash
npm run mobile:start   # Android, iOS и меню Expo
npm run mobile:web     # то же приложение в браузере
```

Веб-сборки SPA задают API-origin при сборке, а не в исходниках:

```bash
npm run mobile:build:web       # same-origin: Next отдаёт и SPA, и /api/v1
npm run mobile:build:lan       # EXPO_PUBLIC_API_BASE_URL = LAN-адрес хоста
npm run mobile:build:emulator  # 10.0.2.2 разрешён (только эмулятор)
```

`build:lan` падает без `EXPO_PUBLIC_API_BASE_URL` и на `localhost`/`10.0.2.2`, `build:web` очищает API-origin (same-origin) и падает, если после экспорта в бандле остался `10.0.2.2`. `npm run build` (Next) делает то же для `public/`, поэтому эмуляторный origin не попадает в standalone/LAN-сборку.

Имя на экранах — WishMoon по умолчанию: константа `PRODUCT_NAME` в `packages/contracts/src/brand.ts`, на неё откатываются `getBrandName()` в `apps/mobile/src/config/env.ts` и `apps/web/src/lib/env.ts`, когда `EXPO_PUBLIC_BRAND_NAME` / `BRAND_NAME` пусты. Переменная — осознанное переопределение из одной CI-переменной, не второй источник: `sync-spa` передаёт в сборку SPA то же значение `BRAND_NAME`, что видит сервер. «Написать в техподдержку» — ссылка `mailto:` на `AUTHOR_EMAIL` из того же файла, окружением не переопределяется.

Публичный адрес для ссылок вишлиста — `EXPO_PUBLIC_WEB_ORIGIN` (пусто → `EXPO_PUBLIC_API_BASE_URL`: сайт и API на одном домене, AD-26). В веб-сборке, если обе переменные пусты, берётся origin страницы, отдавшей SPA: задеплоенному вебу отдельный домен не нужен, но ссылка с preview-деплоя ведёт на его же хост. Для `npm run mobile:web` страница — Metro (:8081), где `/l/*` нет; локально задайте `EXPO_PUBLIC_WEB_ORIGIN=http://localhost:3000`. В native страницы нет — задайте одну из переменных. Неверное значение не подменяется — ссылка просто не собирается.

### Проверки

```bash
npm run typecheck   # tsc в web, mobile и packages/contracts
npm run lint        # ESLint web, mobile, contracts и границы AD-17
npm test            # Vitest во всех workspaces с тестами
npm run test:affected # тесты, затронутые изменениями относительно origin/staging
npm run build       # expo export (web) + prisma generate + next build (output: 'standalone')
```

`npm run test:affected` учитывает локальные изменения, включая новые файлы. Для прогона конкретного PR используйте `npm run test:affected -- --base <ref>` на его чистом checkout, указав SHA базового коммита PR. Для уже влитого squash-коммита это его первый родитель (`HEAD^`). Если база недоступна или изменились общие пакеты, настройки либо миграции, команда запускает полный набор.

CI использует выборочный прогон для PR в `staging` и полный `npm test` для PR в `main` и push в обе ветки.

### Миграции БД

Схема — `apps/web/src/db/schema.prisma`, миграции — `apps/web/src/db/migrations`. После изменения схемы:

```bash
npm run migrate
```

Это алиас для интерактивного `prisma migrate dev` в `apps/web`. Для выкладки выполните из корня:

```bash
npm run migrate:deploy -w @gift-list/web
```

Команда применяет миграции Prisma, затем пересчитывает `User.nameNormalized` через `normalizeForSearch()` в Node. Оба шага используют одно подключение. Среди переменных процесса приоритет у `DIRECT_URL`, затем у `DATABASE_URL`. Если обе отсутствуют, команда ищет их в том же порядке в `apps/web/.env`. После прерывания повторите ту же команду. Пересчёт читает профили порциями и обновляет только отличающиеся поисковые значения.

Стартовый каталог фиксированных тегов (`dream`, `need-now`, `someday`) создаёт data-миграция `20261106120000_fixed_tags_catalog`, поэтому отдельный `prisma db seed` в деплое не нужен. Повторный деплой безопасен: миграция идемпотентна по `slug` и не перезаписывает подписи, изменённые ADMIN. `prisma db seed` остаётся для разработки и ручного ремонта — он добавляет недостающие языковые ключи, не удаляя строки.

PIN: `prisma` и `@prisma/client` — **7.10.0** (не ставьте bare `prisma@latest` — он может указать на Prisma 8 RC).

### Деплой (Vercel)

В настройках проекта Vercel Root Directory = `apps/web`. Команду установки задаёт `apps/web/vercel.json`: `cd ../.. && npm ci`. Из `apps/web` npm ставит только зависимости `@gift-list/web`, а сборке нужен и `expo` из `apps/mobile`: `scripts/sync-spa.mjs` экспортирует веб-версию приложения в `public/`.

Сборка — `output: 'standalone'` с корнем трассировки в корне репозитория (AD-16), поэтому сервер лежит в `apps/web/.next/standalone/apps/web/server.js`. `apps/web/scripts/copy-standalone-assets.mjs` после сборки сам кладёт `.next/static` и `public` в `.next/standalone/apps/web`, вручную ничего копировать не нужно.

### Деплой вне Vercel

1. Соберите проект из корня: `npm run build`, не голый `next build`: удаление `.env*` и копирование статики и `public` в standalone делает `apps/web/scripts/copy-standalone-assets.mjs`.
2. Доставьте на сервер (в образ) каталог `apps/web/.next/standalone`: статика и `public` уже внутри.
3. До старта сервера выполните `npm run migrate:deploy -w @gift-list/web` из полного чекаута с установленными зависимостями и подключением к целевой базе. Дождитесь успешного завершения миграций Prisma и пересчёта поисковых имён.
4. Запускайте `node apps/web/.next/standalone/apps/web/server.js` из корня репозитория, а не `next start`. Если в образ скопировано только содержимое `standalone`, запускайте `node apps/web/server.js` из этого каталога.
5. Конфигурация и секреты рантайма — из окружения процесса, список переменных в `apps/web/.env.example`; переменные SPA — в `apps/mobile/.env.example`. Исключение: отображаемое имя — константа `PRODUCT_NAME` в `packages/contracts/src/brand.ts` с необязательным переопределением `BRAND_NAME`; оно вшивается ещё при сборке в страницы, которые Next.js пререндерит (`/`, 404: `apps/web/src/app/layout.tsx` берёт `getBrandName()` в metadata), а `sync-spa` передаёт то же `BRAND_NAME` в сборку SPA как `EXPO_PUBLIC_BRAND_NAME`; остальные `EXPO_PUBLIC_*` — в SPA в `public/` (`sync-spa`). Веб-сборка SPA всегда same-origin: `sync-spa` очищает `EXPO_PUBLIC_API_BASE_URL` и падает, если после экспорта в бандле остался эмуляторный `10.0.2.2`. Для LAN/телефона собирайте отдельно: `npm run mobile:build:lan` с `EXPO_PUBLIC_API_BASE_URL` в окружении процесса (не в `.env`), например `http://192.168.1.20:3000`. `EXPO_PUBLIC_WEB_ORIGIN` в веб-сборке не обязателен (без него ссылка вишлиста берёт origin страницы), а native-сборке нужна эта переменная или `EXPO_PUBLIC_API_BASE_URL`.

`PORT` и `HOSTNAME` по умолчанию — `3000` и `0.0.0.0`. В Docker задайте `HOSTNAME=0.0.0.0` явно: Docker подставляет в `HOSTNAME` id контейнера, и сервер не будет слушать 127.0.0.1 внутри контейнера.

Сборка удаляет из standalone все файлы `.env*`, которые туда копирует Next.js. Не кладите `.env` в образ: репозиторий публичный, секреты в нём не хранятся (D-17).

### Стек

- Next.js 16.3.8 (App Router) · React 19 · Tailwind 4 · TypeScript · ESLint
- shadcn/ui · Forest Paper (light only)
- Prisma 7.10.0 + PostgreSQL
- Слои `apps/web`: `src/app` → `src/actions` → `src/domain` → `src/db`

## BMAD в репозитории

- Установка: BMAD Core + модуль **BMM** (v6.12.0), инструменты **Claude Code**, **Cursor**, **Codex** — каталог `_bmad/`, навыки в `.claude/skills/` (Claude Code) и `.agents/skills/` (Cursor, Codex).
- Артефакты планирования: `_bmad-output/planning-artifacts/`.
- Первый артефакт: [продуктовый бриф (RU)](_bmad-output/planning-artifacts/briefs/brief-gift-list-2026-09-29/brief.md).
- PRD: [Gift List PRD (RU)](_bmad-output/planning-artifacts/prds/prd-gift-list-2026-09-30/prd.md) · [addendum](_bmad-output/planning-artifacts/prds/prd-gift-list-2026-09-30/addendum.md) — Раунд 1 без оплаты; платежи в Раунде 2.
- UX (Раунд 1): [DESIGN.md](_bmad-output/planning-artifacts/ux-designs/ux-gift-list-2026-09-30/DESIGN.md) · [EXPERIENCE.md](_bmad-output/planning-artifacts/ux-designs/ux-gift-list-2026-09-30/EXPERIENCE.md).
- Architecture (Раунд 1): [ARCHITECTURE-SPINE.md](_bmad-output/planning-artifacts/architecture/architecture-gift-list-2026-09-30/ARCHITECTURE-SPINE.md).

## Повторная установка / обновление BMAD

```bash
npx bmad-method@latest install \
  --directory . \
  --modules bmm \
  --tools claude-code,cursor,codex \
  --user-name "Sergey" \
  --communication-language Russian \
  --document-output-language Russian \
  --output-folder _bmad-output \
  --yes
```

Статус: `npx bmad-method@latest status`
