<!-- bmad:context -->
<!-- Verified 2026-11-16 against 4ec676a. Managed by bmad-project-context; edits inside this block are replaced on refresh. Keep anything you want preserved outside the markers. -->

## Gift List

Сервис вишлистов: клиент Expo (Android, iOS, браузер) и сервер Next.js 16 с Prisma и PostgreSQL, монорепозиторий на npm workspaces (D-41, AD-26). Планирование — `_bmad-output/planning-artifacts/` (PRD, `ARCHITECTURE-SPINE.md`, UX, эпики), статус историй — `_bmad-output/implementation-artifacts/sprint-status.yaml`.

## Policy

- Не пушьте напрямую в `staging` и `main` и не делайте в них force-push. Код попадает в `main` только через `staging`, кроме срочного фикса; порядок выкладки, миграции и ручные настройки GitHub — `docs/deployment-environments.md`.
- Одна задача — одна ветка и один PR в `staging`; ветку заводите от `staging`, а PR мержится squash-ом. Несвязанные изменения не смешивайте в одном PR, а заводите под них отдельную ветку. Если у задачи есть ID в Linear (`CLE-N`), укажите его в названии PR.
- Имя ветки — `<тип>/cle-N-кратко` латиницей в kebab-case, без `cle-N`, если задачи в Linear нет: `feature/cle-76-srok-zhizni`, `fix/cle-92-reset-password`. Тип: `feature` (новое поведение), `fix` (исправление), `chore` (CI, зависимости, инфраструктура), `docs` (только документация). `hotfix/*` — только срочный фикс от `main` в `main`: `guard-main` пропускает в `main` лишь `staging` и `hotfix/*`, поэтому для обычных задач этот тип не берите. `sync/*` — ручное обратное вливание `main → staging` при конфликте. Если инструмент сам дал ветке свой префикс (`claude/…` — у приложения Claude, `cursor/…` — у агента Cursor, имя пользователя — у Linear), переименуйте её по этому правилу до первого push: `git branch -m <новое-имя>`.
- Продвижение в `main` — отдельный PR `staging → main`, мержится merge-коммитом, не squash-ом: иначе истории веток разойдутся и следующий мерж принесёт конфликты.
- Срочный фикс — исключение из правила «ветка от `staging`»: ветка `hotfix/*` от `main`, PR в `main`, мерж squash-ом. Другие ветки и хотфикс с коммитами из `staging` в `main` не пройдут, это проверяет `guard-main`. После мержа фикс сразу же вливается обратно в `staging`: PR `main → staging` открывает `back-merge.yml`, мержите его merge-коммитом. Без обратного вливания `staging` разойдётся с продом, а squash вместо merge разведёт истории веток.
- Коммитьте и открывайте PR только по просьбе человека; PR мержит человек.
- Документы в `_bmad-output/` пишите на русском.
- PRD, эпики и архитектуру меняйте только через `bmad-correct-course` или `bmad-architecture`, не правкой вручную.
- Истории продукта — в `epics.md` и `sprint-status.yaml`, Linear — трекер задач (команда CleverWebAgency, проект Gift List). Любую задачу, которая меняет код или конфигурацию, — из Linear или нет — реализуйте через `bmad-build`, чтобы вместе с файлами обновлялись история, `sprint-status.yaml` и документация; без него — только мелкие механические правки (опечатки, форматирование). Если задача соответствует истории, работайте по этой истории и её критериям приёмки; если история не указана, найдите её в `epics.md`. Задачи без истории (инфраструктура, CI) тоже ведите через `bmad-build`, но без BMAD-истории. Если задача меняет решения из PRD, эпиков или архитектуры, сначала пройдите `bmad-correct-course`.
- Создавая задачу в Linear, начинайте название с номера истории (`Story 1.3: …`) или пишите в описании «Без истории»; в описании укажите путь к истории в `epics.md`, связанные решения (`D-…`, `AD-…`), что сделать и когда готово. Не переписывайте критерии приёмки в задачу — источник правды `epics.md`.
- Заводя пакет задач в Linear, сначала сверьте, что уже сделано (`sprint-status.yaml`, статусы в Linear, `main` и `staging`), и разложите следующие истории по волнам. Описание задачи — разделы «История», «Что сделать», «Порядок», «Готово, когда». В «Порядке» укажите волну, после каких задач начинать (ссылки на `CLE-N`), с чем можно делать параллельно, что задача блокирует, с чем её лучше взять одним заходом и с чем она конфликтует по файлам. Те же связи поставьте в Linear: блокеры — `blockedBy`, «одним заходом», «конфликтует по файлам» и «связана» — `relatedTo`. Истории, которые ждут открытого решения или задач без карточек, не заводите — назовите их и причину человеку.
- Беря задачу Linear в работу, одним вызовом `save_issue` переводите её в `In Progress` и ставьте `assignee: "me"` — это владелец подключения Linear MCP, то есть тот, кто запустил агента. Если задача уже назначена на другого человека, не переназначайте её, а спросите.
- Не меняйте номера историй и ключи в `sprint-status.yaml`.
- Репозиторий публичный до переезда с Vercel (D-17): не коммитьте секреты, `.env*` и реальные строки подключения; образец — `apps/web/.env.example`.
- Prisma, `.env*` и секреты — только в `apps/web`.
- Не используйте сервисы Vercel (Cron, Blob, KV, Edge Config) и API одной платформы (AD-16); задачи по расписанию — Route Handler в `app/api/cron/*` под секретом.
- `apps/mobile` импортирует только `@gift-list/contracts` и `@gift-list/ui`, импорт `apps/web` запрещён (AD-17). UI обоих приложений — только из `packages/ui` на Tamagui (AD-2): импорт по подпутям, не из `"tamagui"`; по API v3 сверяйтесь с `https://tamagui.dev/llms.txt` и `*.manifest.ts` компонентов.
- React в `apps/web` и `apps/mobile` — одна версия, по Expo SDK; все `@tamagui/*` — одна версия, `@tamagui/native` в корневом `package.json`. После обновления зависимостей проверка в CI ловит вложенные копии (AD-28).

## Where things are

- Перед правкой кода в `apps/web` прочтите [apps/web/AGENTS.md](apps/web/AGENTS.md): в Next.js 16 API отличаются от привычных.
- Перед любой работой с интерфейсом (`apps/**/*.tsx`, `apps/**/*.css`) прочтите `.cursor/rules/ux-design.mdc` (автоматически он грузится только в Cursor), нужные разделы `DESIGN.md` и `EXPERIENCE.md` в `_bmad-output/planning-artifacts/ux-designs/ux-gift-list-2026-09-30/` и историю в `_bmad-output/planning-artifacts/epics/epics-gift-list-2026-09-30/epics.md`. Спека главнее `mockups/app-key-screens.html`; `prototype/index.html` устарел — не используйте.
- Статус подарка и поля брони меняет только `GiftStatusService`, видимость желания решает только `VisibilityPolicy`: перед правкой брони, дружбы или чтения желаний прочтите AD-7…AD-10 в `ARCHITECTURE-SPINE.md`.
- Конфигурацию сервера читайте только через `getEnv()` из `apps/web/src/lib/env.ts`; новую переменную добавляйте в `envSchema`.

## Running and verifying

- Команды запускайте из корня; зависимость ставьте в свой workspace: `npm install <pkg> -w @gift-list/web`. Lock один — корневой `package-lock.json`, lock в workspace не создавайте.
- Node.js 24.22.1+ (линия 24.x, как на Vercel; `engines` в корневом `package.json`): в более ранних версиях не закрыты уязвимости из октябрьского выпуска безопасности Node.js 2026, а Node 20 больше не поддерживается.
- `prisma` и `@prisma/client` закреплены на 7.10.0: не ставьте `prisma@latest`, он может указать на Prisma 8 RC.
- `npm run migrate` запускает интерактивный `prisma migrate dev` для разработки. Для staging и production запускайте из корня `npm run migrate:deploy -w @gift-list/web` с подключением целевой базы. Команда выполняет миграции Prisma и пересчёт поисковых имён в Node. Порядок выкладки описан в `docs/deployment-environments.md`.
- CI (`.github/workflows/ci.yml`) на PR и push в `staging` и `main` гоняет `typecheck`, `lint`, `test`, `build` и запуск standalone-сервера; локально перед PR прогоните те же `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`.
- Сборка — `output: 'standalone'`: вне Vercel запускайте `node apps/web/.next/standalone/apps/web/server.js`, не `npm start` (`next start`).

## Storybook (visual catalog)

- Каталог компонентов — Storybook для web (react-native-web + Vite) в корневом `.storybook/`: `npm run storybook` → http://localhost:6007 (порт 6006 не используем), сборка — `npm run build-storybook`.
- Stories обязательны для новых и изменённых компонентов `packages/ui` (раздел `UI/…`) и `apps/mobile/src/ui` (раздел `App/…`): файл `<component>.stories.tsx` рядом с компонентом, все состояния из `DESIGN.md` и `EXPERIENCE.md` (normal, disabled, busy, error, empty, длинная кириллица) и проверка на 360 px через `globals.viewport`.
- Стандарт каталога: у каждого базового компонента общей библиотеки есть песочница `Playground` (простые свойства в панели через `propDoc` / `argTypes` из `.storybook/argTypes.ts`, тексты — тестовые фразы на русском) и страница Docs (`autodocs`). Все готовые витрины состояний живут на Docs: у историй, нужных только там, метка `tags: ["!dev"]`, а в левом списке остаются Playground и 1–2 самых частых состояния (или пара кадров, которые одной ручкой не показать — два вида рядом, открытие с кнопки).
- Обёртки над базовым компонентом в каталог не добавляем: другое содержимое того же окна или кнопки — пример на Docs базового компонента, а не отдельный пункт меню.
- Слои и подсказки на Docs не рисуем inline: у открытого окна, меню, тоста или `Tooltip` ставьте `docs.story.inline: false` и достаточный `iframeHeight` — иначе слой накрывает описание и соседние примеры.
- Если история на Docs включает пресет телефона (w360, кадр 780 px), рамке тоже нужен достаточный `iframeHeight` (около 860 px), иначе витрина обрезается.
- `IconButton` — тонкая обёртка над режимом «только иконка» у `Button`; `InfoButton` остаётся составным контролем (подсказка или окно). Отдельных страниц в каталоге им нет, примеры — на Docs у `Button`.
- `Dialog` и `BottomSheet` делят общий контракт слоя, но это два разных показа, как в `DESIGN.md`: окно по центру только с фейдом и шторка снизу с ручкой и подъёмом. В каталоге одна страница `UI/Dialog`, оба показа — на её Docs. Внутренний `LayerFrame` в каталог не добавляем.
- Малополезные истории без визуала (Layout, ScrollView, PageScroll, SafeArea) в каталог не добавляем: `Screen` / `PageContainer` / `Column`, прокрутка и `SafeArea` — каркас экрана в коде, отдельной страницы каталога им не нужно.
- Перед PR смотрите панель a11y (`@storybook/addon-a11y`, `parameters.a11y.test: "todo"`): нарушения видны в панели, но сборку пока не валят.
- Экранные истории (`App/*Screen`, у которых кадр — сам экран) ставят `parameters: { layout: "fullscreen", screenFrame: true }`: `.storybook/preview.tsx` даёт им кадр высотой во вьюпорт без отступов каталога, иначе `Screen`/`SafeArea`/`PageScroll` схлопываются в 0 и экран выглядит пустым.
- Hover, focus и pressed не подделывайте стилями: показывайте настоящие состояния — сфокусируйте элемент в `play` или напишите «наведите / Tab» в описании story. Тема и ширина окна — общая панель каталога, отдельных ручек под них не заводим.
- Stories — dev-only: ни `src/index.ts`, ни приложения их не импортируют, в прод-бандлы они не попадают, `storybook-static/` в `.gitignore`. Провайдеры приложения в каталоге заменяются моками из `.storybook/mocks` (роутер, env, safe area, иконки), код компонентов из-за этого не меняется.
- `/ui-check` — не каталог, а dev-проверка серверного рендера Tamagui в Next (Story 1.10): его примеры не дублируют stories.

## Conventions that differ from defaults

- `packages/contracts` и `packages/ui` не собираются: отдают исходники TS (`exports` → `src/index.ts`), веб транспилирует их через `transpilePackages`. Не добавляйте build-шаг и `dist/`.
- `packages/ui` — тема (`src/tokens.ts` и `src/config.ts`, значения из frontmatter `DESIGN.md`) и компоненты обоих клиентов. В пакете нет API, env, Prisma и строк интерфейса: тексты приходят пропсами, шрифты — из `expo-font` (приложение) и `next/font` (Next). Платформенные различия хранятся в парах `*.ts`/`*.native.ts`. Чего не хватает экрану, добавляйте в пакет, а не в `StyleSheet` приложения. `scripts/check-boundaries.mjs` (часть `npm run lint`) падает на второй копии `react`, `react-dom`, `tamagui` и `@tamagui/*` в lock и на импорте из `"tamagui"`.
- Тонкая обёртка над `SafeAreaView` / `useSafeAreaInsets` из `react-native-safe-area-context` в `packages/ui` — **утверждённое** исключение из «только Tamagui и React» (AD-2, уточнение 2026-11-10): обёртка без API, env, данных и текстов. Это `SafeArea` из `@gift-list/ui` (`src/safe-area.tsx` и нативный `safe-area.native.tsx`): экран ставит её один раз под `Screen` вместо `SafeAreaView style={{ flex: 1 }}`, вложенных обёрток не ставится, а `SafeAreaView` из библиотеки экраны не импортируют (правило в `scripts/check-boundaries.mjs`).
- `apps/web/public/` генерируется: `npm run build` пересоздаёт его из Expo-web экспорта `apps/mobile` (`scripts/sync-spa.mjs`). Не правьте его — меняйте исходники в `apps/mobile`.

<!-- /bmad:context -->

## Завершение задачи и статусы

- Ответственный за задачу агент (Codex, Claude, Grok Bot, Cursor или OpenCode с DeepSeek) сверяет карточку Linear и историю BMAD перед передачей на ревью и при закрытии. Для пакета проверьте каждую входящую историю. Исполнитель микрозадачи передаёт результат координатору, который отвечает за статус всей истории.
- При начале реализации переведите существующий ключ истории в `in-progress` в `_bmad-output/implementation-artifacts/sprint-status.yaml`. Когда реализация готова к ревью, обновите карточку Linear до `In Review`, а полностью реализованную историю — до `review` в той же рабочей ветке. При правке YAML обновите `last_updated`, сохраните ключи и комментарии.
- При закрытии перечитайте «Готово, когда» карточки и критерии истории в `epics.md`. Переведите карточку через `save_issue` в `Done`, когда выполнены условия карточки, включая её требования к слиянию или выкладке. Переведите историю в `done`, когда принята вся история, включая предусмотренную ручную проверку. Если карточка покрывает часть истории, оставьте истории статус фактического этапа. Для задачи «Без истории» обновите только Linear. Для эпика действует раздел «Epic acceptance testing».
- Если мерж или приёмка предстоят после передачи задачи, укажите, какого события ждёте. Агент, который получает подтверждение, повторяет сверку и вносит оставшееся обновление по обычным правилам веток и PR. Перед итоговым ответом перечитайте карточку и строку YAML, укажите `CLE-N → статус` и `ключ истории → статус`. Если у исполнителя нет доступа к Linear, укажите фактическое ограничение и точный переход для координатора.

## Правила интерфейса

- Перед любой UI-задачей прочитайте `docs/ui-rules.md` — «Правила интерфейса и антипаттерны»: делай / не делай, почему, как проверить. Документ переносимый, к WishMoon не привязан; номера правил постоянные — на них ссылаются эпики и задачи.
- Ревью UI-PR — по чек-листу в конце `docs/ui-rules.md`. Новое правило, найденное на ревью, добавляйте в этот файл сразу, в том же пакете, что и исправление.
- Общий компонент `packages/ui` или `apps/mobile/src/ui` меняется вместе со stories в Storybook и правкой `DESIGN.md`; без stories пакет не принимается (AD-34).
- Фон всех экранов — декоративный `StarfieldBackground` из `packages/ui`; он уже стоит в каркасе страницы `Screen`, поэтому экраны его не импортируют и второго фона (картинки, градиента) под ним не рисуют. Формы передают `starfieldIntensity="subtle"`, внутренняя админка — `starfield={false}`; декоративная анимация — правило 24 в `docs/ui-rules.md`.

## Рабочие ветки Codex

- Перед первой правкой в новой задаче создайте отдельную ветку от актуальной `origin/staging` с именем по правилам раздела Policy. Если пользователь указал другую базовую ветку, создайте рабочую ветку от неё. Если он указал существующую рабочую ветку, используйте её.
- Продолжая ту же задачу, используйте её рабочую ветку. Для задач, где требуется только чтение или анализ, ветку не создавайте.

## uv для воркфлоу BMAD

`uv` — быстрый менеджер пакетов и окружений Python. Он нужен только скриптам и воркфлоу BMAD (`uv run` для `_bmad/scripts/` и скриптов навыков). Приложение на Python не зависит. Локальная установка (Windows, macOS, Linux) — в README, раздел «uv». Облачные агенты получают `uv` через `.cursor/environment.json`: `install` вызывает `.cursor/install.sh` (`npm ci` и `uv` в `/usr/local/bin`).

## Code style: named functions

- **Компоненты React — только именованные функции.** `export function WishCard() {}`, `export default function Screen() {}`. Анонимные компоненты запрещены: никаких `const X = () => <…/>`, `export default () => <…/>`, `memo(() => …)`, `forwardRef((props, ref) => …)` — передавайте именованную функцию: `forwardRef(function GhostButton(props, ref) {…})`.
- **`displayName` рядом с компонентом.** Сразу после компонента — `X.displayName = "X";`, строка равна имени функции (для generic — имени без параметров: `ChoiceGroup.displayName = "ChoiceGroup";`). Прод-сборка минифицирует terser и переименовывает `function WishCard` в `function a`, поэтому без строки React DevTools показывает `Anonymous`. Правило действует для экспортируемых компонентов `src/ui`, экранов `app/` и неэкспортируемых компонентов в этих файлах; хуки (`useAuth`, `useLayerClosed`) и обычные хелперы строка не трогает.
- **Фабрики и HOC.** Если компонент создаётся фабрикой или HOC, задайте ему `displayName`.
- **Прочие функции — тоже именованные.** Хелперы, обработчики событий и колбэки эффектов, где это разумно, объявляйте функциями: `function handlePress() {}`. Стрелки допустимы только для однострочных style-колбэков `Pressable` (`style={({ pressed }) => [...]}`), простых колбэков методов массивов (`.map(x => …)`, `.filter(…)`), однострочных апдейтеров состояния (`setCount((value) => value + 1)`) и однострочных заглушек в моках тестов (`vi.fn(() => true)`, `vi.mock(…)`).
- **Что проверяет линтер.** ESLint (`react/function-component-definition`, `react/display-name` в `apps/mobile` и `apps/web`) проверяет только компоненты; именование остальных функций — на ревью. Тест `apps/mobile/src/ui/component-names.test.tsx` падает, если у экспортированного компонента `src/ui` нет `displayName`, равного имени экспорта, или если у экрана `app/` `displayName` не совпадает с именем `default`-функции.
- **`KEEP_FNAMES` для локальной отладки.** `KEEP_FNAMES=1` заставляет terser сохранять имена всех функций и классов (включая библиотеки) в web-экспорте, чтобы в DevTools были имена из минифицированного бандла; это ~+10% JS, и на Vercel флаг никогда не ставится. Windows PowerShell: `$env:KEEP_FNAMES=1; node apps/web/scripts/sync-spa.mjs` (или `npm run build` в `apps/web`), затем `Remove-Item Env:KEEP_FNAMES`; bash: `KEEP_FNAMES=1 node apps/web/scripts/sync-spa.mjs`.

## Epic acceptance testing

- Когда все истории эпика в `sprint-status.yaml` переходят в `done`, проведите итоговое приёмочное тестирование эпика в отдельной сессии агента, до ретроспективы и до перевода эпика в `done`. Промпт — `_bmad-output/implementation-artifacts/epic-N-qa-prompt.md` по образцу `epic-1-qa-prompt.md`: критерии приёмки всех историй эпика из `epics.md`, проверки CI, сквозные сценарии и известные долги из `deferred-work.md`. Агент только проверяет, код не меняет; отчёт — `epic-N-qa-report.md` рядом с промптом. Дефекты из отчёта заводите задачами в Linear.
