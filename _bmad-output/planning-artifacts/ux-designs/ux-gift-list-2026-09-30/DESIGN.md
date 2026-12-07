---
name: Gift List
description: "Вишлист с видимостью на каждом желании и бронью «Куплю сам». Одно приложение Expo (React Native + react-native-web) на Android, iOS и в браузере — раздел App; четыре серверные страницы Next.js (/l, /i, /unsubscribe, /admin) — раздел Next-страницы. Компоненты и токены — один пакет packages/ui на Tamagui (AD-2), светлая и тёмная темы (дизайн-система v8 «Ночное небо»; прежнее ограничение «только светлая тема», UX-A8, снято владельцем 2026-11-18). Пилот на русском, мультиязычность заложена (кириллица + латиница)."
status: final
created: 2026-09-30
updated: 2026-11-29
language: ru
workflow: bmad-ux
round: 1
palette: night-sky
sources:
  - "{planning_artifacts}/prds/prd-gift-list-2026-09-30/prd.md"
  - "{planning_artifacts}/architecture/architecture-gift-list-2026-09-30/ARCHITECTURE-SPINE.md"
  - "{planning_artifacts}/epics/epics-gift-list-2026-09-30/epics.md"
  - "{planning_artifacts}/briefs/brief-gift-list-2026-09-29/brief.md"
colors:
  # v8 «Ночное небо» (2026-11-18, владелец): светлая тема. Значения переносятся в
  # тему Tamagui в packages/ui и больше нигде в коде не повторяются (AD-2).
  # Тёмная тема — блок colors-dark ниже; ключи в обоих блоках совпадают один в один,
  # поэтому компоненты берут $токены и о теме не думают.
  # Primary — сплошной индиго (#2B3A7A), единственная яркая кнопка экрана.
  # accent — спокойная secondary: полупрозрачный фиолетовый фон, текст accent.11.
  # Жёлтого и золотого в палитре нет ни в одной роли.
  primary: '#2B3A7A'
  primary-hover: '#1E2B69'
  primary-foreground: '#FFFFFF'
  accent: '#EDEBF4'
  accent-hover: '#E5E2F1'
  accent-foreground: '#5B4C97'
  # Рамка спокойной secondary-кнопки и выбранного чипа: та же фиолетовая гамма шага 7.
  accent-border: '#BAB4E0'
  # v8 secondary: полупрозрачная фиолетовая заливка (accent.8 при α .18/.27) —
  # ложится на страницу или карточку, текст accent.11 проходит AA на обеих.
  accent-soft: 'rgba(157,149,213,0.18)'
  accent-soft-hover: 'rgba(157,149,213,0.27)'
  background: '#F3F1EC'
  foreground: '#1C1A2E'
  surface: '#FFFEFB'
  surface-raised: '#FFFEFB'
  # Бегунок переключателя: v8 держит его светлым в обеих темах (трек — primary вкл. / border-strong выкл.).
  switch-thumb: '#FFFFFF'
  muted: '#ECE7DF'
  muted-foreground: '#56565C'
  border: '#DAD6CE'
  border-strong: '#89888F'
  ring: '#2B3A7A'
  # Кольцо фокуса на тёмных и цветных поверхностях (toast): 15.0:1 к foreground.
  ring-inverse: '#F3F1EC'
  # Семантические статусы желания (не brand-chrome). Бронь — фиолетовый accent.11
  # на accent.3: жёлтой пары status-reserved/status-reserved-bg больше нет.
  status-open: '#2C7352'
  status-reserved: '#5B4C97'
  status-reserved-bg: '#EEEDFD'
  status-closed: '#56565C'
  # Тоны тостов (v8): success — зелёный, warning — приглушённый терракотово-розовый,
  # НЕ жёлтый и не янтарный (жёлтого в палитре нет); error — это destructive.
  success: '#2C7352'
  warning: '#7E4A42'
  destructive: '#C4473D'
  destructive-hover: '#B1352D'
  destructive-foreground: '#FFFFFF'
  scrim: '#1C1A2E'
  # Звёздный фон (D-87): на бумаге звёзды синие, второй тон светлее — чтобы поле
  # читалось как глубина, а не как шум. star-glow — мягкое свечение крупных звёзд.
  star: '#3D5BC7'
  star-warm: '#6D86DC'
  star-glow: 'rgba(61,91,199,0.35)'
  # Подложка звёздного фона: в светлой теме та же бумага, отдельного «неба» нет.
  background-space: '#F3F1EC'
colors-dark:
  # v8 «Ночное небо» (2026-11-18, владелец): тёмная тема. Те же ключи, что в colors.
  # Объём дают разница тонов слоёв и блик по верхней грани (блок effects), а не
  # большие тени; primary — periwinkle, текст на нём тёмный.
  primary: '#7C8CFF'
  primary-hover: '#8FA0FE'
  primary-foreground: '#0E0E20'
  accent: '#373458'
  accent-hover: '#413E64'
  accent-foreground: '#C6BCEB'
  accent-border: '#6F6895'
  accent-soft: 'rgba(180,167,224,0.18)'
  accent-soft-hover: 'rgba(180,167,224,0.25)'
  background: '#0E0E20'
  foreground: '#F3F1F8'
  surface: '#1B1B3A'
  surface-raised: '#272642'
  switch-thumb: '#F3F1F8'
  muted: '#272642'
  muted-foreground: '#BABBD4'
  border: '#302F4B'
  border-strong: '#717289'
  ring: '#7C8CFF'
  ring-inverse: '#0E0E20'
  status-open: '#A1D1B6'
  status-reserved: '#C6BCEB'
  status-reserved-bg: '#211E2A'
  status-closed: '#BABBD4'
  success: '#A1D1B6'
  warning: '#E0B4AA'
  destructive: '#EE8A80'
  destructive-hover: '#FC9C91'
  destructive-foreground: '#0E0E20'
  scrim: '#06041A'
  # Ночное небо (D-87): белые и бежевые звёзды; подложка темнее обычного фона —
  # глубина неба за контентом. Свечение крупных звёзд — полупрозрачный белый.
  star: '#F3F1F8'
  star-warm: '#E6D3B3'
  star-glow: 'rgba(243,241,248,0.45)'
  background-space: '#070913'
typography:
  # D-46 (Sergey 2026-10-28): Lora 600 + Manrope 400, 500, 600 — оба с кириллицей и латиницей (Google Fonts, OFL;
  # подмножества latin, latin-ext, cyrillic, cyrillic-ext). Fraunces и DM Sans заменены: в них нет кириллицы.
  # v8 (2026-11-18): заголовки — Lora 600 (display, display-sm, heading), интерфейс — Manrope.
  # Имена ролей прежние, значения — из v8-шкалы: display 34, h2 → display-sm 22,
  # h3 → heading 18, h4 → body-strong 15, bodyLg → body 16, button 14/500,
  # label 13/500, caption 12. Новых имён не заводим, чтобы экраны не переписывать.
  # В React Native lineHeight задаётся в px: fontSize × множитель, округлить до целого.
  display:
    fontFamily: 'Lora'
    fontSize: 34px
    fontWeight: '600'
    lineHeight: '1.24'
    letterSpacing: '-0.018em'
  display-sm:
    fontFamily: 'Lora'
    fontSize: 22px
    fontWeight: '600'
    lineHeight: '1.27'
    letterSpacing: '-0.018em'
  heading:
    fontFamily: 'Lora'
    fontSize: 18px
    fontWeight: '600'
    lineHeight: '1.33'
    letterSpacing: '-0.006em'
  body-strong:
    fontFamily: 'Manrope'
    fontSize: 15px
    fontWeight: '600'
    lineHeight: '1.47'
  body:
    fontFamily: 'Manrope'
    fontSize: 16px
    fontWeight: '400'
    lineHeight: '1.5'
  body-sm:
    fontFamily: 'Manrope'
    fontSize: 13px
    fontWeight: '400'
    lineHeight: '1.38'
  button:
    fontFamily: 'Manrope'
    fontSize: 14px
    fontWeight: '500'
    lineHeight: '1.43'
  label:
    fontFamily: 'Manrope'
    fontSize: 13px
    fontWeight: '500'
    lineHeight: '1.38'
  caption:
    fontFamily: 'Manrope'
    fontSize: 12px
    fontWeight: '400'
    lineHeight: '1.33'
rounded:
  # v8 (2026-11-18): 8 — кнопки и поля, 16 — карточки и диалоги, 20 — шторка.
  # 6 — бейджи, чекбоксы, чипы. Круглыми остаются только аватары, switch и бегунок.
  sm: 6px
  md: 8px
  lg: 16px
  xl: 20px
  full: 9999px
effects:
  # v8 (2026-11-18): объём. Светлая — двухслойная мягкая тень; тёмная — разница тонов
  # слоёв и блик по верхней грани, больших теней нет. Градиентов, glow и стекла нет.
  shadow-card-light: '0 1px 3px rgba(40,35,25,0.08), 0 12px 28px -4px rgba(40,35,25,0.08)'
  shadow-card-hover-light: '0 2px 4px rgba(40,35,25,0.10), 0 18px 36px -6px rgba(40,35,25,0.12)'
  shadow-popover-light: '0 2px 6px rgba(40,35,25,0.08), 0 24px 48px -12px rgba(40,35,25,0.18)'
  shadow-card-dark: '0 1px 2px rgba(4,4,20,0.4), 0 8px 24px -8px rgba(4,4,20,0.5)'
  shadow-card-hover-dark: '0 12px 32px -8px rgba(4,4,20,0.6)'
  shadow-popover-dark: '0 18px 48px -12px rgba(4,4,20,0.7)'
  highlight-card-light: 'inset 0 1px 0 rgba(255,255,255,1)'
  highlight-modal-light: 'inset 0 1px 0 rgba(255,255,255,1)'
  highlight-button-light: 'inset 0 1px 0 rgba(255,255,255,0.22)'
  highlight-card-dark: 'inset 0 1px 0 rgba(255,255,255,0.15)'
  highlight-modal-dark: 'inset 0 1px 0 rgba(255,255,255,0.18)'
  highlight-button-dark: 'inset 0 1px 0 rgba(255,255,255,0.15)'
spacing:
  # 4-кратная шкала; в RN — dp/pt, в браузере — CSS px.
  page-gutter: 16px
  page-gutter-lg: 24px
  section-gap: 32px
  card-padding: 16px
  grid-gap: 16px
  card-min: 280px
  max-content: 720px
  max-form: 560px
  max-wide: 1120px
  sidebar: 264px
  right-column: 300px
  tab-bar: 56px
  header: 56px
  touch-target: 44px
  control-height: 48px
  dialog-width: 480px
  detail-width: 640px
  column-gap: 24px
  avatar-sm: 28px
  avatar-md: 40px
  avatar-lg: 64px
  icon-nav: 24px
  icon-inline: 20px
  icon-small: 16px
  pill-height: 24px
  chip-height: 28px
  row-height: 56px
  photo-thumb: 72px
  # [ASSUMPTION: UX-A12] Точки перехода по ширине окна (не устройства).
  bp-medium: 600px
  bp-expanded: 1024px
  bp-wide: 1280px
components:
  # --- общее: приложение и Next-страницы ---
  button-primary:
    background: '{colors.primary}'
    foreground: '{colors.primary-foreground}'
    radius: '{rounded.md}'
    min-height: '{spacing.control-height}'
    typography: '{typography.button}'
  button-reserve:
    background: '{colors.primary}'
    foreground: '{colors.primary-foreground}'
    radius: '{rounded.md}'
    min-height: '{spacing.control-height}'
    typography: '{typography.button}'
  button-secondary:
    background: '{colors.accent-soft}'
    foreground: '{colors.accent-foreground}'
    border: '1px solid {colors.accent-border}'
    radius: '{rounded.md}'
    min-height: '{spacing.control-height}'
  button-outline:
    background: 'transparent'
    foreground: '{colors.foreground}'
    border: '1px solid {colors.border-strong}'
    hover-background: '{colors.muted}'
    hover-border: '{colors.foreground}'
    radius: '{rounded.md}'
    min-height: '{spacing.control-height}'
  button-ghost:
    background: 'transparent'
    foreground: '{colors.foreground}'
    hover-background: '{colors.muted}'
    radius: '{rounded.md}'
    min-height: '{spacing.touch-target}'
  gift-card:
    background: 'transparent'
    radius: '{rounded.lg}'
    photo-ratio: '4:5'
    photo-radius: '{rounded.lg}'
    photo-shadow: 'effect shadow-card (light: two layers, dark: highlight + shallow layers)'
    hover-photo-shadow: 'effect shadow-card-hover'
    padding: '0; текст под плиткой — 8 px сверху, 4 px по бокам'
  status-pill-open:
    background: '{colors.surface}'
    foreground: '{colors.muted-foreground}'
    border: '1px solid {colors.border}'
    dot: '{colors.status-open}'
    radius: '{rounded.sm}'
    typography: '{typography.caption}'
  status-pill-reserved:
    background: '{colors.surface}'
    foreground: '{colors.muted-foreground}'
    border: '1px solid {colors.border}'
    dot: '{colors.status-reserved}'
    radius: '{rounded.sm}'
    typography: '{typography.caption}'
  status-pill-closed:
    background: '{colors.surface}'
    foreground: '{colors.muted-foreground}'
    border: '1px solid {colors.border}'
    dot: '{colors.status-closed}'
    radius: '{rounded.sm}'
    typography: '{typography.caption}'
  visibility-chip-public:
    background: '{colors.surface}'
    foreground: '{colors.primary}'
    border: '1px solid {colors.border-strong}'
    radius: '{rounded.md}'
    icon: 'globe'
  visibility-chip-friends:
    background: '{colors.muted}'
    foreground: '{colors.foreground}'
    border: '1px solid {colors.border-strong}'
    radius: '{rounded.md}'
    icon: 'users'
  visibility-chip-secret:
    background: 'transparent'
    foreground: '{colors.muted-foreground}'
    border: '1px dashed {colors.border-strong}'
    radius: '{rounded.md}'
    icon: 'lock'
  owner-action-label:
    background: '{colors.muted}'
    foreground: '{colors.foreground}'
    border-left: '3px solid {colors.accent-foreground}'
    radius: '{rounded.md}'
    padding: '12px'
  reservation-phase:
    foreground: '{colors.status-reserved}'
    typography: '{typography.label}'
  input:
    background: '{colors.surface}'
    foreground: '{colors.foreground}'
    border: '1px solid {colors.border-strong}'
    hover-border: '{colors.muted-foreground}'
    focus-border: '{colors.ring}'
    error-border: '{colors.destructive}'
    radius: '{rounded.md}'
    min-height: '{spacing.control-height}'
  switch:
    track-on: '{colors.primary}'
    track-off: '{colors.border-strong}'
    thumb: '{colors.switch-thumb}'
    thumb-on-border: '1px solid {colors.primary-foreground}'
  toast:
    background: '{colors.surface}'
    foreground: '{colors.foreground}'
    border: '1px solid {colors.border}'
    action-foreground: '{colors.primary}'
    close-foreground: '{colors.muted-foreground}'
    focus-ring: '{colors.ring}'
    radius: '{rounded.lg}'
    max-width: '{spacing.dialog-width}'
    shadow: 'effect shadow-card'
    icon: '{spacing.icon-inline}'
    tone-info: '{colors.primary}'
    tone-success: '{colors.success}'
    tone-warning: '{colors.warning}'
    tone-error: '{colors.destructive}'
  toast-error:
    background: '{colors.surface}'
    foreground: '{colors.foreground}'
    border: '1px solid {colors.border}'
    icon-foreground: '{colors.destructive}'
    action-foreground: '{colors.primary}'
    focus-ring: '{colors.ring}'
    radius: '{rounded.lg}'
    shadow: 'effect shadow-card'
  empty-state:
    title: '{typography.display-sm}'
    body: '{typography.body}'
    body-foreground: '{colors.muted-foreground}'
  badge-count:
    background: '{colors.primary}'
    foreground: '{colors.primary-foreground}'
    radius: '{rounded.sm}'
    typography: '{typography.caption}'
  tag-chip:
    background: '{colors.background}'
    foreground: '{colors.muted-foreground}'
    radius: '{rounded.md}'
    typography: '{typography.caption}'
  list-row:
    background: '{colors.surface}'
    border-bottom: '1px solid {colors.border}'
    min-height: '{spacing.row-height}'
    padding: '8px {spacing.card-padding}'
    unread-indicator: '{colors.primary}'
  reservation-card:
    background: '{colors.surface}'
    border: '1px solid {colors.border}'
    radius: '{rounded.lg}'
    padding: '{spacing.card-padding}'
  wish-photo:
    background: '{colors.muted}'
    radius: '{rounded.lg}'
    ratio: '4:5'
    placeholder: 'спокойная тонированная плитка (accent или muted по хешу названия), светлое пятно и месяц, без текста'
  collection-card:
    background: 'transparent'
    cover-ratio: '3:4'
    cover-radius: '{rounded.lg}'
    cover-shadow: 'effect shadow-card'
    title: 'Lora, {typography.heading}'
    count: '{typography.caption}'
  partner-store-card:
    background: '{colors.surface}'
    border: '1px solid {colors.border}'
    radius: '{rounded.lg}'
    shadow: 'effect shadow-card'
    cover-ratio: '16:9'
    logo: 'круг 48 на {colors.accent} в кольце {colors.surface} 4 px, на нижней грани фото'
    promo-chip: 'фон {colors.accent}, текст {colors.accent-foreground}, радиус {rounded.md}, высота 26'
    promo-color: 'фиолетовый, не красный и не жёлтый'
  # --- приложение Expo ---
  tab-bar:
    background: '{colors.surface}'
    border-top: '1px solid {colors.border}'
    min-height: '{spacing.tab-bar}'
    active-foreground: '{colors.primary}'
    inactive-foreground: '{colors.muted-foreground}'
    active-indicator: '3px {colors.primary}, сверху'
    active-weight: '600'
  app-header:
    background: '{colors.background}'
    foreground: '{colors.foreground}'
    min-height: '{spacing.header}'
    title: '{typography.heading}'
  sidebar:
    background: '{colors.surface}'
    border-right: '1px solid {colors.border}'
    width: '{spacing.sidebar}'
    padding: '16px 12px'
  nav-item:
    foreground: '{colors.foreground}'
    radius: '{rounded.md}'
    padding: '10px 12px'
    min-height: '{spacing.touch-target}'
    hover-background: '{colors.muted}'
    active-background: '{colors.muted}'
    active-foreground: '{colors.primary}'
    active-indicator: '3px {colors.primary}, слева'
    active-weight: '600'
  user-menu:
    background: '{colors.surface}'
    border: '1px solid {colors.border}'
    radius: '{rounded.lg}'
  right-column-card:
    background: '{colors.surface}'
    border: '1px solid {colors.border}'
    radius: '{rounded.lg}'
    padding: '{spacing.card-padding}'
  install-hint:
    background: '{colors.surface}'
    border: '1px solid {colors.border}'
    radius: '{rounded.lg}'
    padding: '12px 16px'
  bottom-sheet:
    background: '{colors.surface-raised}'
    radius: '{rounded.xl} {rounded.xl} 0 0'
    scrim: '{colors.scrim} at 40%'
  dialog:
    background: '{colors.surface}'
    radius: '{rounded.lg}'
    width: '{spacing.dialog-width}'
    scrim: '{colors.scrim} at 40%'
  # --- Next-страницы ---
  next-header:
    background: '{colors.background}'
    border-bottom: '1px solid {colors.border}'
    min-height: '{spacing.header}'
  next-panel:
    background: '{colors.surface}'
    border: '1px solid {colors.border}'
    radius: '{rounded.lg}'
    padding: '32px'
    max-width: '{spacing.dialog-width}'
---

# Gift List — Design Spine

> **[DECISION] Палитра C — Forest Paper** подтверждена Sergey (2026-09-30); **заменена дизайн-системой v8 «Ночное небо» 2026-11-18**. Имя продукта выбрано 2026-11-10 — **WishMoon** (D-35); домен — `wishmoon.clever-agency.dev` (D-48). Имя на экранах — константа `PRODUCT_NAME` из `packages/contracts`, переопределяемая `BRAND_NAME` / `EXPO_PUBLIC_BRAND_NAME` (AD-24); в макетах — только плейсхолдер. «Написать в техподдержку» — `mailto:` на `AUTHOR_EMAIL` (`support@wishmoon.clever-agency.dev`) из того же файла (AD-24, D-53).
> **[DECISION] D-40 (2026-10-28).** Один клиент — приложение Expo на Android, iOS и в браузере; дизайн приложения один, с адаптивными раскладками (раздел **App**). Next.js отдаёт только `/l`, `/i`, `/unsubscribe`, `/admin` (раздел **Next-страницы**).
> **[DECISION] v8 (2026-11-18, владелец).** Дизайн-система **v8 «Ночное небо»**: светлая и тёмная темы, сплошной индиго primary, спокойная фиолетовая secondary, никакого жёлтого/золотого, радиусы 8/16/20. Прежнее ограничение **[ASSUMPTION: UX-A8] «только светлая тема» снято**: обе темы обязательны и равноправны; компоненты берут `$`-токены и о теме не думают, тему выбирает приложение (по умолчанию — светлая). Какие изменения уже в коде, а какие в следующих подзадачах — раздел **v8 (2026-11-18)** ниже. **[DECISION] D-46:** пилот на русском, мультиязычность заложена — кириллица и латиница, слева направо (`EXPERIENCE.md` → Локализация).
> **[DECISION] UI-ревью 26.11.2026 (CLE-129, D-50…D-64).** Навигация есть на всех экранах вошедшего (D-50); «Друзья» без видимой шапки (D-51); в карточке желания нет чипа видимости (D-54); новая карточка брони с ценой и фото-заглушкой (D-56); желание открывается страницей `/gifts/{id}`, окно CLE-84 отменено (D-63); «Написать в техподдержку» — строкой хаба `/settings` у вошедшего и у анонима (D-53); профиль и настройки разделены (D-58, D-59); с 29.11 — в `/settings/personal` и хабе `/settings` (D-72). Подробности — `sprint-change-proposal-2026-11-26-ui-review.md`.
> **[DECISION] UI-ревью 29.11.2026 (CLE-147, D-66…D-86, ред. 2026-11-29).** Карточка: название и описание по 2 строки, теги поверх фото (2 места + «+N»), статус «Открыт» не подписывается, бронь — замок на фото (D-76, D-77). Пять разделов навигации, активный — заливкой и весом, без нижней полосы; нижние вкладки — только иконки (D-69). Новые компоненты: `NavTabs`, `OverflowMenu` с `⋮`, `ConfirmDialog` «необратимо», `Avatar` с контрастной обводкой, `HeartButton`, `PhotoOverlay`, `AddCard`, `BirthdayPicker`, `StarfieldBackground`. Обязательное поле — контрастная `*`; кольцо фокуса не обрезается `overflow`; сетка карточек — CSS grid (D-84). Значения прежних токенов не менялись; добавлены токены звёздного фона `star`, `star-warm`, `star-glow` и подложка `background-space` (D-87). Подробности — `sprint-change-proposal-2026-11-29-ui-review-2.md`.

Spines главнее макетов. Ключевые экраны приложения (телефон и широкий браузер) — [`mockups/app-key-screens.html`](mockups/app-key-screens.html). `prototype/index.html` устарел (см. `EXPERIENCE.md` → Foundation).

## v8 (2026-11-18)

Владелец утвердил дизайн-систему **v8 «Ночное небо»** и отменил правило «только светлая тема» (UX-A8). Референс (вне репозитория, только для чтения): `D:\Clever\wishmoon-v8-ref\` — `design-system/README.md` (спека v8 и правила состояний), `design-system/tokens/wishmoon-tokens.json`, `design-system/tokens/contrast-report.csv`, `design-system/previews/` и `blocks/` (светлая и тёмная), `OPENCODE-BRIEF.md` (общие правила и обязательные решения v8). Референс — источник вида, но не код: токены живут только здесь, в frontmatter, и в `packages/ui/src/tokens.ts`.

Что изменилось в этой подзадаче (токены и темы):

- **Две палитры.** `colors` — светлая (`#F3F1EC` фон, `#FFFEFB` карточки), `colors-dark` — тёмная (`#0E0E20` фон, `#1B1B3A` карточки, `#272642` слой выше). Ключи в блоках совпадают один в один; тема Tamagui собирается из блоков в `packages/ui/src/config.ts` (`light` и `dark`).
- **Primary вместо Forest.** Сплошной индиго `#2B3A7A` (тёмная — periwinkle `#7C8CFF`), hover темнее на 8 %. Градиентного CTA нет.
- **Secondary — фиолетовая, полупрозрачная.** `accent` теперь не жёлтая заливка, а спокойная secondary: у кнопки — полупрозрачный `accent-soft` (`rgba(157,149,213,.18)`, hover `.27`; тёмная — `rgba(180,167,224,.18)`/`.25`) поверх страницы или карточки, рамка `accent-border`, текст `#5B4C97`; у чипов и заливок — сплошной `accent` `#EDEBF4`. Жёлтого/золотого (`#D4A017`) в палитре нет ни в одной роли; старые `#D4A017`/`#C39315` из темы ушли.
- **Статус брони — фиолетовый.** Жёлтая пара `status-reserved` / `status-reserved-bg` (`#7A5E07` на `#F5E6B8`) заменена на `#5B4C97` на `#EEEDFD` (6.21:1); `status-open` — зелёный `#2C7352` на `muted`, `status-closed` — серый. `status-open`/`status-reserved`/`status-closed` не меняют имён, меняют значения.
- **Типографика.** Заголовки — Lora 600: `display` 34/42, `display-sm` 22/28, `heading` 18/24 (`heading` перешёл с Manrope на Lora). Интерфейс — Manrope: `body-strong` 15/22, `body` 16/24, `button` 14/20/500, `label` 13/18/500, `caption` 12/16. Имена ролей прежние.
- **Радиусы.** `sm` 6 (бейджи, чипы, чекбоксы), `md` 8 (кнопки и поля), `lg` 16 (карточки и диалоги), `xl` 20 (шторка). Круглыми остаются только аватары, switch и бегунок (`full`).
- **Объём (блок `effects`).** Светлая — двухслойная мягкая тень `card`, усиленная `card-hover`, и `popover` для слоёв; тёмная — то же плюс блик по верхней грани `inset 0 1px 0 rgba(255,255,255,0.15)`, объём даёт разница тонов слоёв. Тени, блики и `surface-raised` уже в токенах; стекла, blur, glow и scrim-постера нет.
- **Контраст.** Все пары текста и фона проверены в обеих темах: текст ≥ 4.5:1, UI (рамки полей, фокус, иконки) ≥ 3:1, провалов нет; сводная таблица — `design-system/tokens/contrast-report.csv` в референсе. Исключение, как и в v8: белый текст на коралловом `#C4473D` — 4.87:1.

Базовые компоненты и карточка желания (подзадачи 2–4, 2026-11-18):

- **Кнопки.** `primary` и `reserve` — сплошной индиго (одна яркая CTA на экран), `secondary` — спокойная фиолетовая заливка с рамкой `accent-border`, новый `outline` — нейтральная с рамкой `border-strong`, `ghost` — прозрачная с текстом `foreground`, `destructive` — коралл. Радиус 8, кольцо фокуса 2 px с отступом 2 px. Новый `IconButton` — иконочная кнопка 44 × 44 с рамкой 1 px (`outline`) или без неё (`plain`). Disabled и busy остаются прежними: 40 % и 60 % непрозрачности с блокировкой hover/press (DECISION 2026-11-10); черновик v8 рисует disabled нейтральной плашкой, но в этой спеке правило про непрозрачность сильнее — менять его отдельным решением.
- **Поля и выбор.** `input` и `textarea` — радиус 8, рамка `border-strong`, на hover `muted-foreground`, на фокусе `ring` плюс кольцо 2 px с отступом 2 px; ошибка — `destructive` с текстом под полем. `Choice` (строки и чипы) — радиус 8. `Switch` — бегунок `switch-thumb`, светлый в обеих темах.
- **Слои.** Тултип — мягкая поверхность `surface` с рамкой `border`, тенью `popover`, отступами 8/12 и без стрелки. Диалог — радиус 16 и тень `popover`. Шторка — радиус 20 сверху, `surface-raised` и тень `popover`.
- **Toast.** Карточка `surface` с рамкой `border`, радиусом 16 и тенью карточки (в тёмной теме к ней добавляется блик по верхней грани), отступы 16/12, иконка 20 сверху. Тон несёт только иконка со своим спокойным цветом: `info` — `primary` (круг с «i»), `success` — зелёная галочка (`{colors.success}`), `warning` — приглушённый терракотово-розовый треугольник (`{colors.warning}`, не жёлтый и не янтарный), `error` — коралловый круг с восклицанием (`{colors.destructive}`); текст остаётся `foreground`, поэтому контраст в обеих темах не ниже AA. Закрытие — иконка 16 `muted-foreground` с подписью из пропса, действие (undo, retry) — текстовая кнопка `primary` с подчёркиванием под сообщением. Две формы карточки: одна строка `label` или заголовок `body-strong` плюс описание. `loading` заменяет иконку спиннером и ставит `aria-busy`, `dismissible=false` убирает крестик у блокирующего тоста, длинный текст переносится, а кнопки остаются 44 × 44. `error` и `warning` объявляются как `alert` (`assertive`), `info` и `success` — как `status` (`polite`). Раньше это была плотная тёмная (и красная) плашка, поэтому кольцо фокуса вернулось к обычному `ring`.
- **Статусы и чипы.** `StatusPill` — нейтральная плашка `surface` с рамкой 1 px и точкой 6 px цвета статуса, слово остаётся главным. `VisibilityChip` и `TagChip` — радиус 8; выбранный тег — фиолетовая заливка `accent` с рамкой `accent-border`; свой тег — рамка `accent-border` и звезда `accent-foreground`.
- **Скелетоны и пустое состояние.** Блоки скелетона — радиус 8 на `muted`, карточка-скелетон — `surface` с рамкой; `EmptyState` уже был на токенах и не менялся (иллюстрация — в подзадаче экранов).
- **Меню строки.** `OverflowMenu` показывает иконку `MoreVertical` 16 px (не текстовое `⋮`) в кнопке 44 × 44 с радиусом 8, пункты меню подсвечиваются `muted`. Деструктивные пункты идут последними, после разделителя.
- **Аватар.** Новый `Avatar` в `packages/ui`: фото или инициалы на `muted` (текст `muted-foreground`, 5.9:1 в светлой и 7.7:1 в тёмной), размеры `avatar-sm` 28 / `avatar-md` 40 / `avatar-lg` 64, необязательная точка статуса с кольцом цвета фона. Контрастная обводка 2 px (1 px `border-strong` снаружи + 1 px `surface` внутри) нарисована внутрь круга, поэтому размер токена не меняется; имя без букв (эмодзи, пустое) даёт иконку `User`. Слово статуса приходит переведённым (`statusLabel`) и входит в подпись для диктора; рядом с написанным именем аватар помечается `decorative`.
- **Карточка желания и сетка.** `WishCard` — вертикальная Pinterest-карточка: фото-плитка 4:5 с радиусом 16 и тенью `shadow-card` (в тёмной теме — блик по верхней грани), поверх фото снизу — теги (2 «места», при 3+ — первый тег и «+N», D-76); под ней на фоне страницы название (2 строки), описание (2 строки с многоточием), цена без магазина и строка брони (только у зрителей: владельцу бронь не видна — D-49). «Открыт» не подписывается, плашка статуса остаётся только у особого состояния — «Получен» (D-77). Чипа видимости на карточке нет (D-54); Tab идёт на карточку, затем на ⋮. Фото в контракте желания пока нет, поэтому на плитке — заглушка v8: спокойный тон (`accent` или `muted` по хешу названия), светлое пятно и месяц, без текста. У идеи подборки фото есть: `imageUrl` карточки рисует настоящую картинку на всю плитку (`object-fit: cover`), заглушка остаётся запасным видом. На странице желания — та же заглушка в `WishPhoto` на всю ширину (4:5, от `medium` — 16:9), под ней все теги (D-76). Круглой кнопки брони в углу нет: карточка не отдаёт действие брони (оно живёт на странице желания). Тень карточки — одно значение на тему (`shadow-card` / `shadow-card-hover`), чтобы компонент не спрашивал имя темы. Скелетон повторяет ту же форму, а сетка стала 2 колонки до `bp-expanded` и 3 от него — горизонтальных строк желаний нет ни на одном экране.
- **Вторая тема и цвета из темы.** Цвета больше не лежат в `createTokens`: Tamagui разрешает `$имя` цветового свойства сначала по токенам, потом по теме, поэтому токен `primary` замораживал все `$primary` на светлом значении и тёмная тема не рисовалась. Теперь цвета живут только в темах `light`/`dark` (`packages/ui/src/config.ts`), а `colors`/`colorsDark` остаются палитрой для JS и для `useThemeColor`. Отдельный тест (`theme.test.tsx`) проверяет, что под `theme="dark"` компонент получает `#7C8CFF`; Storybook переключает тему на панели, включая docs.
- **Магазины-партнёры и подборки.** Новые `PartnerStoreCard` (вариант C: обложка 16:9, знак в круге на её нижней грани, название, категория, промо-чип на `accent`), `PartnerStoreRail` (заголовок, метка «Партнёры» с «i», «Все», горизонтальная лента — единственный такой слайдер) и `CollectionCard` (вариант A: обложка 3:4, название Lora и число идей под ней). Текста на фото нет; без фото — общая заглушка `PhotoPlaceholder` (тон по хешу названия, месяц или монограмма магазина). Строки — пропсы, в пакете нет ни данных, ни переводов; на экраны не подключены — данных партнёров и подборок в продукте пока нет.
- **Друзья.** `PersonRow` получил аватар 40 (общий `Avatar`), вариант `row` — простой список с разделителями без карточек, и @ник роли `body-sm` (13/400). Экран «Друзья» переведён на вариант A: строки-разделители, чип только у важного, ответ на запрос — 32 px круги «принять» (заливка `primary`) и «отклонить» в зоне 44×44, пункты ⋮ и их поведение прежние. Для варианта D (две панели на широком экране) добавлен презентационный `FriendsTwoPane` и story: экран остаётся однопанельным, потому что вишлист выбранного друга требует отдельного запроса, а не только раскладки. **Своя страница (CLE-153/П5.3):** `/community/friends` — отдельная страница без внутреннего ряда сегментов; сверху `NavTabs`-ссылки со счётчиками, ниже только свой круг. Строка — ссылка на `/u/{ник}`, `⋮` — её сосед; в меню только «Удалить из друзей» и «Заблокировать» (оба destructive, блок последним), пункта «Открыть профиль» нет. Чип «Друзья» в списке не повторяется: отношение здесь и так ясно. Поиск среди друзей — при трёх и больше (D-52), список подгружается по курсору. **Свои страницы подписок (CLE-153/П5.4):** `/community/following` и `/community/followers` — две отдельные страницы, по одному списку на каждой, того же вида, что «Друзья»: `NavTabs`-ссылки со счётчиками сверху, строки `PersonRow` с разделителями. Своего переключателя «Я подписан · Мои подписчики» на страницах нет. На «Я подписан» чип не повторяется (все строки — подписки), действия в `⋮`: «Добавить в друзья» (если не друг), «Отписаться», «Заблокировать». На «Мои подписчики» чип «Подписан на вас» / «Взаимная подписка», в `⋮`: «Добавить в друзья», «Подписаться» в ответ / «Отписаться», «Убрать подписчика» (с confirm) и «Заблокировать». Счётчики строки и первая страница списка — один ответ на список: для числа читается только первая страница, курсор не догружается. Сохранённые первые страницы при входе в раздел показываются сразу, без скелетонов, и тихо перечитываются в фоне, но не чаще раза в 30 с на список (П5.8, П5.9): переход между страницами раздела в этом окне запросов не шлёт, возврат позже — по одному тихому запросу. «Принять» в «Запросах» добавляет друга в первую страницу «Друзей» и её счётчик без отдельного чтения списка.

Чего эти подзадачи **не** делают (следующие шаги v8): магазины-партнёры, «Подборки» варианта A, экраны «Друзья» (мобильный A и веб D), иллюстрация пустого состояния, подключение `Avatar` к экранам и строкам, фото желаний (сейчас у всех — заглушка). До них экраны рисуются прежними раскладками, но уже на токенах и компонентах v8.

В браузере рамка кнопки с одной иконкой прозрачная в обычном, недоступном и занятом состояниях. Заливка принадлежит внутренней плашке 32 или 44 px. Подложка сердечка закреплена на кнопке, а значок лежит поверх подложки. Чип даты и теги закреплены внутри плитки `WishCard` поверх изображения или затемнения. Текст каждого `TagChip` лежит над собственной подложкой. Меню строки остаётся под плиткой рядом с названием. В `AppShell` нижняя панель и боковое меню располагаются выше фиксированного звёздного фона.

У занятой кнопки с одной иконкой спиннер цвета `foreground` виден на прозрачной зоне нажатия. Светлый бегунок включённого переключателя отделяет от дорожки обводка 1 px цвета `primary-foreground`. В тёмной теме обводка тёмная, в светлой — белая.

## Brand & Style

Gift List — тихий координатор подарков для узкого круга: ясность статуса важнее праздничного шума. Визуальный тон v8 «Ночное небо»: индиго (`{colors.primary}`) — главное действие, навигация, фокус; спокойная фиолетовая `{colors.accent}` — secondary и «ваша бронь»; коралловый `{colors.destructive}` — только удаление и ошибки. Фон `{colors.background}` — тёплая бумага в светлой теме и ночной синий `colors-dark` в тёмной; карточки — `{colors.surface}`, чтобы список читался как записи на листе.

Один визуальный язык на всех поверхностях: приложение на телефоне, то же приложение в браузере и четыре Next-страницы. Приложение не копирует Material или iOS-стиль: системные только жесты, шторки, выбор даты и клавиатура. Next-страницы собраны из тех же компонентов `packages/ui`, что приложение.

Избегать: градиентного CTA, glow, стекла и blur, жёлтого и золотого, emoji в chrome, pill-кластеров на hero, второго яркого brand-цвета рядом с primary.

## Colors

Две темы с одинаковым набором ролей: `colors` (светлая) и `colors-dark` (тёмная) во frontmatter. Компоненты берут только `$`-токены, поэтому одна и та же разметка рисуется в обеих темах; тему выбирает приложение (`GiftListProvider`, по умолчанию светлая).

- **Primary Indigo (`{colors.primary}`)** — единственная яркая кнопка экрана, активная навигация, ссылки, фокус (`{colors.ring}`), включённый переключатель. Светлая — `#2B3A7A` (текст `{colors.primary-foreground}` 10.6:1), тёмная — periwinkle `#7C8CFF` с тёмным текстом (6.4:1).
- **Accent Violet (`{colors.accent}`)** — спокойная secondary: полупрозрачная фиолетовая заливка `{colors.accent-soft}` (accent.8 при α .18, hover .27), текст `{colors.accent-foreground}` (5.5:1 на странице и 6.1:1 на карточке в светлой, 7.8:1 и 6.6:1 в тёмной) и рамка `{colors.accent-border}` той же гаммы. Это не «вторая primary»: заливка тише primary и не спорит с ним; в этом же фиолетовом тоне — выбранный чип и «ваша бронь».
- **Switch thumb (`{colors.switch-thumb}`)** — бегунок переключателя остаётся светлым в обеих темах (в светлой `#FFFFFF`, в тёмной `#F3F1F8`), состояние несёт трек: `{colors.primary}` включён, `{colors.border-strong}` выключен.
- **Ring inverse (`{colors.ring-inverse}`)** — кольцо фокуса на плотной цветной заливке, где `{colors.ring}` не видно (запас на будущие поверхности; toast в v8 — светлая карточка и берёт обычное `{colors.ring}`).
- **Background (`{colors.background}`)** — фон всех экранов и шапки приложения: тёплая бумага `#F3F1EC` в светлой, ночной синий `#0E0E20` в тёмной.
- **Surface / Surface raised (`{colors.surface}`, `{colors.surface-raised}`)** — карточки, вкладки, боковое меню, шторки, диалоги; `surface-raised` — слой над карточкой (поповер, меню, поле на карточке). В светлой оба `#FFFEFB`, в тёмной `#1B1B3A` и `#272642`.
- **Border / Border-strong.** `{colors.border}` — разделители и контур карточек (декоративный, 1.1–1.2:1). `{colors.border-strong}` — контур того, с чем взаимодействуют: поля, переключатель в выкл., secondary-кнопки, чипы видимости: 3.5:1 к карточке в светлой и 3.5:1 в тёмной (WCAG 1.4.11). На `{colors.muted}` не ставить.
- **Статусы:** `открыт` → `{colors.status-open}` на `{colors.muted}`; `забронирован` → фиолетовый `{colors.status-reserved}` на `{colors.status-reserved-bg}` (6.2:1 светлая, 9.2:1 тёмная); `закрыт` → `{colors.status-closed}` на `{colors.muted}` (приглушённо, не как ошибка). Жёлтой пары у брони больше нет.
- **Destructive (`{colors.destructive}`)** — удаление желания, блок, «Выйти», «Удалить аккаунт», toast «Нет сети». Не для `закрыт`. Коралл `#C4473D` в светлой, `#EE8A80` в тёмной. Снятия чужой брони владельцем больше нет (D-49).
- **Success (`{colors.success}`)** — зелёный того же семейства, что и `{colors.status-open}` (`#2C7352` в светлой, `#A1D1B6` в тёмной): подтверждения и галочка тоста `success`. На карточке 5.7:1 в светлой, 9.7:1 в тёмной; для длинного текста остаётся `foreground`, зелёный — только для иконки и короткой отметки.
- **Warning (`{colors.warning}`)** — приглушённый терракотово-розовый (`#7E4A42` в светлой, `#E0B4AA` в тёмной), только для предупреждений и треугольника тоста `warning`. Это не жёлтый и не янтарный: жёлтого/золотого в палитре нет ни в одной роли. На карточке 7.1:1 в светлой, 8.9:1 в тёмной.
- **Scrim (`{colors.scrim}` 40%)** — подложка под шторкой, диалогом и выдвижным меню. Не опускать ниже 40%. Прочие прозрачности: pressed — затемнение 8%, disabled — 40%.
- **Звёздный фон (`{colors.star}`, `{colors.star-warm}`, `{colors.star-glow}`, `{colors.background-space}`)** — декоративное поле за контентом (D-87): светлая тема — синие звёзды `#3D5BC7` (5.3:1 к бумаге) и более светлый второй тон `#6D86DC` (3.1:1), тёмная — белая `#F3F1F8` и бежевая `#E6D3B3` на подложке `#070913`. `{colors.star-glow}` — полупрозрачный ореол крупных звёзд. `{colors.background-space}` в светлой теме равен `{colors.background}` (та же бумага, отдельного «неба» нет), в тёмной — темнее него, поэтому контраст текста на подложке не падает, а растёт: `foreground` на `#070913` — 17.7:1. Цвета звёзд не переносятся на смысловые элементы и больше нигде не повторяются.
- **Hover-затемнение кнопок** (v8). Hover кнопки — её фон, затемнённый на 8%: `primary-hover` `#1E2B69` (текст 13.1:1), `accent-hover` `#E5E2F1` (5.6:1), `destructive-hover` `#B1352D` (6.2:1); в тёмной теме — свои hover-значения из `colors-dark`. secondary на hover темнит границу до `{colors.foreground}`, ghost — фон `{colors.muted}`. Значения нормативны; в frontmatter и в `packages/ui/src/tokens.ts` они попадают одной правкой, потому что `tokens.test.ts` сверяет блок `colors` с кодом один в один.

**Контраст (проверено 2026-11-18, обе темы).** Текст ≥ 4.5:1, UI (рамки полей, фокус, иконки) ≥ 3:1, провалов нет. Светлая: foreground на paper 15.0:1, на карточке 16.8:1; muted-foreground на paper 6.5:1, на карточке 7.2:1, на muted 5.9:1; primary на paper 9.4:1; текст на accent 6.1:1; status-open на muted 4.6:1; status-reserved на своём фоне 6.2:1; destructive на карточке 4.8:1; ring-inverse на foreground 15.0:1; border-strong к карточке 3.5:1, к paper 3.1:1. Тёмная: foreground на фоне 17.0:1, на карточке 14.8:1; muted-foreground на карточке 8.8:1; primary на фоне 6.4:1; текст на accent 6.6:1; status-reserved на своём фоне 9.2:1; border-strong к карточке 3.5:1. Компромисс v8: белый текст на коралле `#C4473D` — 4.87:1, на грани нормы; темнее цвет делать нельзя, станет «тревожно-красным». `{colors.border}` (1.1:1) не несёт смысла сам по себе — только разделяет. Полная таблица пар — `design-system/tokens/contrast-report.csv` в референсе v8.

## Typography

- **Display (`Lora`, 600)** — заголовки. `display` 34/42 — редкий акцент: заголовок пустого состояния, имя владельца на вишлисте и профиле, приветствие на `/i`; один display на экран. `display-sm` 22/28 — заголовки Next-страниц и логотип. `heading` 18/24 — заголовок экрана в шапке, заголовки секций и слоёв. Lora не используется для body, кнопок и навигации.
- **UI (`Manrope`)** — всё остальное: `body-strong` 15/600 — название желания и имена в строках списков; `body` 16/24 — основной текст; `body-sm` 13/18/400 — `@ник`, второстепенные строки и подписи под фото; `button` 14/20/500 — текст кнопок; `label` 13/18/500 — подписи полей, пункты меню, строка брони; `caption` 12/16 — вспомогательный текст, pill, подписи вкладок.
- Цена — цифры lining tabular, код валюты после неразрывного пробела.
- Масштаб шрифта системы (Dynamic Type, «Размер шрифта» Android, zoom браузера) не отключается. Раскладка выдерживает 200%: строки переносятся, кнопки растут по высоте, текст не обрезается многоточием в действиях. Поэтому высоты в токенах — `min-height`, не фиксированные. Исключение одно: подписи нижних вкладок ограничены `maxFontSizeMultiplier = 1.5`; на iOS при долгом нажатии — Large Content Viewer. Проверка: 200% Android, AX3 iOS, zoom 200% и 400% в браузере.
- Логотип в боковом меню и шапках Next-страниц — `display-sm`.
- **Языки.** Шрифты покрывают кириллицу и латиницу, включая расширенные наборы (украинский, белорусский, польский, немецкий и т.п.). Подключать подмножества `latin`, `latin-ext`, `cyrillic`, `cyrillic-ext`; без системной подмены глифов. Перед добавлением нового языка — проверить его буквы в обоих шрифтах (например, казахские Ұ, Ү, Һ). Manrope шире DM Sans: подписи тестировать с самым длинным языком, а не с русским.

## Layout & Spacing

Шкала кратна 4. Gutter `{spacing.page-gutter}` на compact, `{spacing.page-gutter-lg}` от medium. Ритм секций `{spacing.section-gap}`. Формы и чтение — не шире `{spacing.max-form}` / `{spacing.max-content}`; сетка карточек — не шире `{spacing.max-wide}`. Раскладки по ширине окна — раздел **App → Точки перехода**.

## Elevation & Depth

Мягкий объём из двух слоёв (v8). Светлая тема: карточка — двухслойная тень `{effects.shadow-card-light}`, hover — `{effects.shadow-card-hover-light}`, плавающее (шторка, диалог, меню пользователя) — `{effects.shadow-popover-light}`; блик по верхней грани `{effects.highlight-card-light}`. Тёмная тема: больших теней нет — объём даёт разница тонов слоёв (`surface` над `background`, `surface-raised` над `surface`) и блик `{effects.highlight-card-dark}`, у кнопок — `{effects.highlight-button-dark}`. Hover карточки — граница `{colors.primary}` и (на вебе) усиленная тень, без подъёма на 4 px. Градиентов, glow, стекла и blur нет ни в одной теме.

## Shapes

`{rounded.md}` 8 — кнопки, поля, табы, теги и чипы видимости; `{rounded.sm}` 6 — бейджи и статусная pill; `{rounded.lg}` 16 — карточки, диалоги, toast, панели Next-страниц; `{rounded.xl}` 20 — верхние углы шторки. `{rounded.full}` — только аватары, switch и бегунок слайдера; кнопки и карточки pill-формой не делать.

## Components

Общие визуальные правила для приложения и Next-страниц. Как это собрано: компоненты `packages/ui` (Tamagui) — раздел **App**; что отличается на Next-страницах — раздел **Next-страницы**.

| Компонент | Визуал | Когда |
|-----------|--------|-------|
| **Button primary** | `{components.button-primary}` | Сохранить, Войти, Принять, Скопировать ссылку. С `href` — настоящий `<a href>` с тем же видом, **без браузерного подчёркивания и без цветов `:link`/`:visited`/`:active`** (D-84 п. 25) |
| **Button reserve** | `{components.button-reserve}` — сплошной primary, как у главной | Только «Куплю сам» и «Подтвердить» в confirm брони |
| **Button secondary / outline / ghost** | `{components.button-secondary}` (спокойная фиолетовая) / `{components.button-outline}` / `{components.button-ghost}` | Второстепенное: «Загадать», «Поделиться», «Отмена» |
| **Gift card** (в RN — WishCard) | `{components.gift-card}`: вертикальная Pinterest-карточка — фото-плитка 4:5 (`{rounded.lg}`, тень карточки), теги поверх фото снизу с отступом (2 «места», при 3+ — первый тег и «+N»), у чужого желания поверх фото — сердечко; под плиткой название (`body-strong`, 2 строки), описание (`body-sm`, `muted-foreground`, 2 строки) и цена. «Открыт» не подписывается; «Забронирован» — `PhotoOverlay` с замком на фото; строка брони — только у зрителей; у владельца — ⋮, строки брони и чипа видимости нет (D-49, D-54, D-76, D-77) | Все желания, во всех списках: сетка 2/3 колонки на CSS grid. Горизонтальных строк желаний нет. Нажатие на основную зону открывает страницу `/gifts/{id}` (D-63) |
| **Wish photo** | `{components.wish-photo}`: плитка 4:5 на всю ширину карточки, `{rounded.lg}`, заглушка — спокойный тонированный фон с месяцем, без текста | Фото у желания (когда появится) и на месте фото — заглушка, выбранная детерминированно из названия |
| **Status pill** | `{components.status-pill-open}` / `-reserved` / `-closed`: нейтральная плашка, рамка 1 px и цветная точка 6 px | «Открыт» не рендерится ни на карточке, ни на странице (D-77). У зрителей «Забронирован» показывается замком на фото (`PhotoOverlay`), «Получен» — текстом. Владельцу бронь не видна (D-49) |
| **NavTabs** | Ссылки-разделы: текст `label`; активная — заливка `{colors.muted}` и вес 600, **без нижней полосы и подчёркивания**; счётчик `(N)` — справа от подписи в одну строку, не под ней | `/community/*`, страницы подборки и настроек. Настоящие `<a href>` с `aria-current="page"`, зона 44×44; при узком окне ряд переносится целиком, пункт остаётся одной строкой; это переходы по URL, а не `tablist` (D-68, D-84). Нажатие отдаёт событие клика (`onSelect(item, event)`), и экран передаёт `pressLink(item.href)` (`apps/mobile/src/navigation/link-press.ts`): левый клик идёт через роутер без перезагрузки SPA, Ctrl/Cmd/Shift/Alt и средняя кнопка остаются браузеру |
| **SegmentTabs** | Переключатели внутри одной формы: текст `label`; выбранный — заливка `{colors.muted}` и вес 600, **без нижней полосы**; счётчик справа от подписи в одной строке | **В MVP вызовов нет — только каталог:** пять страниц «Сообщества» связаны `NavTabs`, а формам хватает `Choice`; компонент оставлен в `UI/SegmentTabs` до первой формы, которой правда нужен переключатель на месте. Отдельных прод-импортов нет. Для переходов между разделами — `NavTabs`; группа — `tablist` с `aria-selected` и стрелками (D-68, D-84) |
| **OverflowMenu** (⋮) | Кнопка `IconButton` с иконкой `MoreVertical` 16 px в зоне 44×44 — не текстовый символ «⋮»; меню `{components.user-menu}`; деструктивные пункты `destructive`, после разделителя; недоступный пункт — `disabled` с причиной в `hint` (остаётся на месте, приглушён, не нажимается) | Действия строки человека и шапки `/u/{ник}`. Меню — шторка снизу на всех ширинах (решение финального ревью 30.11): поповер у кнопки обрезался бы родителем с `overflow: hidden` (карточка, список), а у шторки уже есть ловушка фокуса, Esc, системное «назад» и один вид на телефоне и десктопе. Фокус входит в меню и возвращается на кнопку (D-81, D-84) |
| **GiftCardMenu** (⋮ карточки) | Меню карточек владельца и брони: тот же слой `Dialog`, пункты — нейтральные строки меню, а не ряд главных кнопок; переключатель-пункт меняет значение на месте и меню не закрывает; деструктивный пункт коралловый, последний и после разделителя, в каком бы порядке ни пришёл | `⋮` карточки желания и карточки брони — единственное меню карточек. Меню строк людей и шапки `/u/{ник}` — `OverflowMenu` (D-81, D-84) |
| **Avatar** | Круг с фото или инициалами на `muted` (`muted-foreground`), **контрастная обводка 2 px**: 1 px `{colors.border-strong}` снаружи + 1 px `{colors.surface}` внутри, кольцо нарисовано внутрь круга и размер токена `{spacing.avatar-sm}` / `-md` / `-lg` не меняет. Инициалы — первые буквы до двух слов (кириллица и латиница); имя из эмодзи или пустое даёт иконку человека `User`, а не пустой круг | Строки людей, шапка `/u/{ник}`, уведомления. `decorative`, если имя уже написано рядом (D-79, D-84) |
| **HeartButton** | Круглая кнопка 44×44 поверх фото (позиционирует родитель), иконка `Heart` `{spacing.icon-inline}`, полупрозрачная подложка `{colors.surface}` (90 %, на hover — 100 %) с тенью `{effects.shadow-card-light}`; кольцо фокуса 2 px снаружи подложки. Подпись для диктора — из пропса, «Добавить в мой вишлист» | Идеи подборок и чужие желания, включая брони. Открывает `/gifts/new?from=…`; на своих желаниях не показывается, закрашенное состояние не хранится (D-75). `onPress` получает событие клика — экран передаёт `pressLink(href)`: обычный левый клик открывает форму через роутер без перезагрузки SPA, остальные — браузеру. В `/u/{ник}` сердечко есть у чужого профиля и нет у своего; в публичном списке по ссылке — у всех, кроме владельца, и адрес источника несёт `listToken`; в бронях — только пока `canOpenGift`, иначе источник уже недоступен |
| **PhotoOverlay** | Полупрозрачный тёмный слой `{colors.scrim}` 40 % на всю площадь фото и иконка `Lock` 28 px по центру — того же размера, что луна-заглушки; иконка — `{colors.switch-thumb}` (единственный токен, остающийся светлым в обеих темах). Слой не перехватывает нажатия; для диктора — `role="img"` и слово из пропса, без пропса — `aria-hidden` | «Забронирован» у зрителей; заменяет текстовую pill статуса на фото (D-77) |
| **AddCard** | Карточка-заглушка формы WishCard: та же плитка 4:5 с `{rounded.lg}`, пунктирная рамка 2 px `{colors.border-strong}` (на hover — `{colors.foreground}`), по центру плитки `+`, подпись в слоте названия под плиткой (2 строки, многоточие) и она же — имя для диктора; кольцо фокуса снаружи плитки | Первая карточка своего вишлиста, открывает `/gifts/new`. Другой кнопки «Добавить желание» нет (D-84). `onPress` получает событие клика — экран передаёт `pressLink(href)`: левый клик идёт через роутер без перезагрузки SPA, Ctrl/Cmd/средняя кнопка — браузеру |
| **ConfirmDialog** «необратимо» | `Dialog` / `BottomSheet` с заголовком-вопросом `heading`, текстом «Отменить это действие будет нельзя» из каталога и парой кнопок; подтверждение — `destructive`, «Отмена» получает фокус при открытии | «Купил», «Подарил», удаление тега, удаление аккаунта. Одинаково на всех ширинах (D-80, D-83) |
| **BirthdayPicker** | Кнопка-поле «День рождения» с выбранной фразой («29 февраля») или пустой подписью → слой `Dialog` (`layout="detail"`): месяцы чипами, затем дни выбранного месяца чипами; **без года**, в феврале 29 дней. «Готово» сохраняет пару и активна только при выбранных дне и месяце; «Очистить» есть только у сохранённого значения; крестик, Esc и клик по затемнению значение не меняют. Смена месяца убирает день, которого в нём нет (31 апреля не выбрать). Месяц и день — группы радиокнопок, поэтому клавиатура проходит Tab + Enter по всем значениям. Рядом отдельное необязательное поле «Год рождения» (список годов) и подсказка, что год никому не показывается | `/settings/personal`. Осознанное исключение из правила «системный выбор даты»: системные выборщики требуют год (D-73). Компонент `packages/ui` (`birthday-picker.tsx`), тексты — пропсами: месяцы (`months`), подписи групп, «Готово», «Очистить» и фраза значения (`formatValue`) |
| **Обязательное поле** | `*` в подписи цветом `{colors.destructive-hover}` — это `tone="destructive"`; сам `{colors.destructive}` на бумаге даёт 4.31:1, ниже 4.5:1, а `destructive-hover` держит 5.45:1 в светлой теме и проходит в тёмной (проверяет тест токенов). Плюс `aria-required` у поля или группы; звёздочка `aria-hidden` и в доступное имя не попадает; на телефоне правила нет в API, поэтому там звучит слово «обязательно» из подписи (`requiredLabel`). Если видимая подпись поля — кнопка (дата брони и продления на телефоне), звёздочку рисует проп `required` у `Button`, а слово «обязательно» остаётся одно — из `ariaLabel` экрана. Необязательное поле без пометки «(необязательно)», если звёздочки в форме есть | Все формы: регистрация, вход, сброс, желание, бронь, «Мои даты», смена email, имя и ник в профиле, админка (D-84) |
| **StarfieldBackground** | Декоративный фон за контентом: звёзды 1–3 px в трёх слоях глубины, медленный дрейф вверх и лёгкое мерцание; светлая тема — синие звёзды, тёмная — белые и бежевые. Цвета — токены `{colors.star}`, `{colors.star-warm}` (свечение — `{colors.star-glow}`), подложка — `{colors.background-space}`; ни один цвет не захардкожен. `pointer-events: none`, яркость сдержанная. Пара `.tsx` (CSS) / `.native.tsx` (Reanimated на UI-потоке), пропсы — в `starfield-background.types.ts` | За контентом **всех** экранов, один раз в каркасе страницы `Screen` (П10.4); на экранах форм — `intensity="subtle"`, внутренняя админка — `starfield={false}`. При «уменьшить движение» статично, на скрытой вкладке и в фоне приложения — пауза (П10, CLE-158) |
| **Visibility chip** | `{components.visibility-chip-public}` / `-friends` / `-secret`; иконка + текст («Все / Друзья / Секрет») | На карточке желания не рендерится (D-54): видимость меняется только в форме. Компонент остаётся в пакете для истории и для показа значения подписью там, где он понадобится. Различаются иконкой и словом, не только цветом |
| **Owner action label** | `{components.owner-action-label}` | **Не используется в MVP (D-49):** компонент остаётся в пакете для истории, в карточке владельца не рендерится. Владелец не видит бронь, «Ждёт вашего подтверждения» и «Срок брони истёк». |
| **Owner change warning** | Общий `ConfirmDialog` на `Dialog` / `BottomSheet`: заголовок `heading`, текст `body`, действия по ситуации «Изменить» / «Удалить» и «Отмена» | Нейтральное предупреждение перед «Изменить», «Удалить» и сужением видимости открытого не-секретного желания: «Кто-то мог уже забронировать или купить этот подарок». Одинаково с бронью и без неё; никогда не показывает бронь (D-49). |
| **Tag chip** | `{components.tag-chip}` | Теги желания: «мечта», «нужно сейчас», «когда-нибудь», свой. Не нажимается в R1. На карточке (`variant="card"`) стоит на фото: полупрозрачная подложка `{colors.surface}` 90 % плашкой-слоем под текстом, одна строка с многоточием у длинного тега; ряд — 2 «места» и «+N», и этот ряд карточки всегда одна строка: длинные теги сжимаются с многоточием, «+N» не сжимается; на странице желания (`slots="all"`) ряд переносится (CLE-150) |
| **Toast** (в т.ч. undo toast) | `{components.toast}`: карточка `surface` с рамкой, тенью карточки и иконкой тона — `info` (primary), `success` (success), `warning` (warning, не жёлтый), `error` (`{components.toast-error}`, коралловая иконка); действие — `primary` | Подтверждения, «Отменить», гонка брони, нет сети |
| **Empty state** | `{components.empty-state}`, один CTA или без него | Пустой вишлист, нет друзей, нет броней, нет уведомлений. Тексты — `EXPERIENCE.md` → Empty states |
| **List row** | `{components.list-row}` | Друзья, подписки, запросы, поиск, контакты, уведомления |
| **Reservation card** | `{components.reservation-card}` на основе WishCard: фото-плитка 4:5, поверх фото вместо тегов — чип-дата «до DD.MM.YYYY» и сердечко; название 2 строки, описание 2 строки, цена, «для @{ник}» ссылкой на `/u/{ник}`; под карточкой — одно видимое действие «Снять бронь», `⋮` — у карточки, в `⋮` — «Купил», «Подарил», «Продлить до…», пункт-переключатель «Показывать другим гостям, что дарю я» (меняет значение на месте, меню не закрывает) (D-56, D-57) | «Мои брони». Цена — текущая цена желания; без цены, если желание недоступно (`canOpenGift = false`). Фото пока нет ни у кого — заглушка `PhotoPlaceholder` (D-56, D-64). «Купил» и «Подарил» — через `ConfirmDialog` «Отменить будет нельзя»; необратимы, поэтому после отметки пункта «Купил» в меню нет, а на карточке стоит чип «Куплено» (D-80). Без тегов и остальных желаний (A-14, AD-7). Видна только держателю: владелец бронь не видит (D-49) |
| **Collection card** | `{components.collection-card}`: обложка 3:4 `{rounded.lg}`, название Lora и число идей; внутри подборки — сетка идей (`CardGridList`, 2/3 колонки): карточки `WishCard` с фото (`imageUrl`) или заглушкой, название и описание по 2 строки, **сердечко** поверх фото | Главная и `/collections`. Идея открывается страницей `/collections/{id}/items/{itemId}`; ссылка магазина и полное описание — только там; кнопки «Добавить в мой вишлист» и состояния «Добавлено» нет (D-75) |
| **Страница идеи подборки** | Как страница желания без брони и видимости: сверху `WishPhoto` на всю ширину колонки (4:5 до `bp-medium`, 16:9 от него; нет фото — та же заглушка с месяцем), **поверх фото справа сверху — `HeartButton`** 44×44; под фото название `display-sm`, полное описание `body` без обрезки и ссылка на магазин (`label` «Ссылка» + ghost-кнопка с адресом); внизу — ссылка «Назад к подборке» на `/collections/{id}`. Колонка — `content` (`{spacing.max-content}`) | Страница `/collections/{id}/items/{itemId}` (D-75, FR-62). Черновик подборки, неопубликованная идея и посторонний `id` — общая 404, без отличий (AD-12). Сердечко открывает `/gifts/new?from=collection-item:{id}&collectionId={id подборки}` через `pressLink`; «Добавить в мой вишлист» на идеях нет |

**Состояния кнопок и нажимаемых поверхностей** (DECISION 2026-11-10; одни и те же у Button, Pressable, Choice, TagChip, VisibilityChip и WishCard):

- **hover** — только при указателе: фон кнопки темнее на 8% (`primary-hover`, `accent-hover`, `destructive-hover`, раздел Colors), secondary — фон `{colors.accent-hover}`, outline — граница `{colors.foreground}` и фон `{colors.muted}`, ghost — фон `{colors.muted}`; у поля темнеет рамка до `{colors.muted-foreground}`, у чипов, toast и ⋮ вид не меняется, курсор — указатель. disabled и busy не реагируют на hover и press — вид не меняется (DECISION 2026-11-10, t312u).
- **pressed** — затемнение фона на 8% (в коде это непрозрачность 0.9; отдельных pressed-токенов не вводится, чтобы не удваивать палитру); у ghost — фон `{colors.muted}`.
- **disabled** — непрозрачность 0.4, `aria-disabled` / `accessibilityState.disabled`, элемент остаётся в порядке фокуса, причина рядом связана с ним (`aria-describedby`) и не бледнеет. Правило одно для кнопок, `Pressable`, радио-строк и чипов: 0.4, не 0.6.
- **busy** — непрозрачность 0.6, `aria-busy`, нажатие и отправка формы заблокированы, рядом с текстом — индикатор ожидания (спиннер 16 px в `currentColor`, вращение линейное); при `prefers-reduced-motion` спиннер статичный, ожидание объявляется `aria-busy`.
- **error** — у поля и у чипа видимая ошибка, не только ARIA: рамка `{colors.destructive}` 1 px плюс текст `destructive` рядом (у чипа — текст, который рендерит экран; у `ChoiceList` — ещё и рамка группы).

### Звёздный фон (D-87, CLE-158)

Декоративный слой `StarfieldBackground` живёт за контентом **всех** экранов приложения: звёзды 1–3 px в трёх слоях глубины медленно летят вверх и мерцают. Светлая тема — синие звёзды, тёмная — белые и бежевые; яркость сдержанная, на экранах форм — `intensity="subtle"`, чтобы текст и поля читались, а контраст оставался по разделу Доступность. Фон не перехватывает касания, клики и фокус (`pointer-events: none`), при «уменьшить движение» статичен, на скрытой вкладке и в фоне приложения — на паузе.

**Реализовано (П10.1–П10.4, 29.11).** Компонент — один, в `packages/ui`, из общего ядра и двух тонких обёрток: веб-половина — `starfield-background.tsx`, чистый CSS на `transform`/`opacity` без JS на кадр (П10.2), `starfield-background.native.tsx` — `react-native-reanimated` на UI-потоке (в `packages/ui` — `peerDependency`, версия из `apps/mobile`; П10.3); общие пропсы — `starfield-background.types.ts`. Генерация звёзд детерминирована по seed; базовая картина — 80 звёзд, скорость ≈ размер × 0,25, крупные (> 2,2 px) с мягким свечением. Подключение — в общем каркасе страницы `Screen` (П10.4); публичные Next-страницы получают тот же web-компонент от того же каркаса. Stories — `UI/StarfieldBackground`: светлая, тёмная, «уменьшить движение» (статично) и подложка под формой; Playground с `density`, `seed`, `intensity`. Сборка каталога, панель a11y и замер веса бандла (`scripts/measure-web-size.mjs`) — за координатором: в микрозадачах пакета `npm run build` и `build-storybook` запрещены.

**Токены (П10.1, 29.11).** `star` — основной тон: светлая `#3D5BC7` (синий, 5.3:1 к бумаге), тёмная `#F3F1F8` (белый); `star-warm` — второй тон: светлая `#6D86DC` (светлее, 3.1:1), тёмная `#E6D3B3` (бежевый); `star-glow` — мягкий ореол крупных звёзд (`rgba(61,91,199,.35)` в светлой, `rgba(243,241,248,.45)` в тёмной); `background-space` — подложка поля: в светлой теме `#F3F1EC`, как `{colors.background}` (отдельного «неба» нет), в тёмной — `#070913`, темнее обычного фона, поэтому контраст текста на ней только растёт (`foreground` — 17.7:1). Значения лежат в frontmatter этого документа и в `packages/ui/src/tokens.ts` одной правкой: `tokens.test.ts` сверяет блоки `colors`/`colors-dark` с кодом.

**Ядро (П10.1).** `packages/ui/src/starfield/starfield-core.ts` — чистые функции без React и платформенных API:

- **Генерация.** По seed (mulberry32; `Math.random` не зовётся ни разу), поэтому сервер, браузер и телефон рисуют одно поле, а story не меняется между рендерами.
- **Картина.** 80 звёзд по умолчанию; `density` — «sparse» 40, «normal» 80, «dense» 120; размер 1–3 px шагом 0.1; три слоя глубины 40/24/16 звёзд с полосами 1–1.6, 1.7–2.2 и 2.3–3 px; свечение у звёзд крупнее 2,2 px (то есть только в ближнем слое).
- **Движение.** Скорость слоя — средний размер × 0,25 px за кадр 60 Гц (у трёх слоёв ≈20, 30 и 40 px/с), мерцание 2,8–5,6 с шагом 0,1 с с собственной фазой у каждой звезды, базовая прозрачность 0,3–0,9, у `intensity="subtle"` — × 0,55. Плитка поля — 720 px, слой проходит её за `travelMs` = плитка / скорость: обёртка повторяет плитку по вертикали, поэтому px/с не зависят от высоты окна и раскладку не нужно мерить в JS.
- **Правило движения.** `starfieldState({ visible, reduceMotion })` даёт одно место для правила: «уменьшить движение» → `static` (статичная картинка), скрытая вкладка или фон приложения → `paused`, иначе `running`.

**Веб-обёртка (П10.2, 29.11).** `packages/ui/src/starfield/starfield-background.tsx` — веб-половина платформенной пары: базовый `.tsx` и `.native.tsx` (Metro предпочитает `.native.tsx` на телефоне, как у остальных компонентов пакета; в эпике пара названа `.web.tsx` / `.native.tsx`, фактически — базовый `.tsx` и `.native.tsx`). Пропсы обеих половин — в `starfield-background.types.ts`, чтобы половины не импортировали друг друга. Компонент — один декоративный слой `position: fixed; inset: 0`, `z-index: 0`, `pointer-events: none` и `aria-hidden`; подложка — `{colors.background-space}`. Контент экрана стоит выше своим позиционированным слоем (`z-index` больше нуля) — так его подключает каркас страницы `Screen` (П10.4).

- **Движение — чистый CSS.** Каждый слой — плитка 720 px, повторённая по вертикали (`background-repeat`); высота слоя `calc(100% + 720px)`, поэтому после прохода ровно на плитку картинка совпадает и цикл бесшовный при любой высоте окна. Дрейф — `@keyframes` только на `transform: translate3d(0, -720px, 0)`, мерцание — `opacity` на трёх подгруппах слоя (у подгруппы средняя длительность и фаза её звёзд). Нет `requestAnimationFrame`, `setInterval`, замеров раскладки и JS на кадр: всё на композиторе.
- **Звёзды.** Радиальные градиенты в `background-image`, цвет — `color-mix` от `{colors.star}` / `{colors.star-warm}` с базовой прозрачностью звезды; у крупных звёзд второй градиент-ореол `{colors.star-glow}`. Ни одного захардкоженного цвета.
- **«Уменьшить движение» и пауза.** В инжектированный `<style>` входит `@media (prefers-reduced-motion: reduce) { animation: none !important; }` — правило сильнее инлайновых стилей и гасит обе анимации, оставляя статичную картинку. Скрытая вкладка → `animation-play-state: paused` по `visibilitychange` (слушатель, не кадр). Проп `reduceMotion` — только переключатель для story и тестов: настройку ОС из каталога не поставить.
- **Каталог и тесты.** Story `UI/StarfieldBackground`: Playground (`density`, `seed`, `intensity`), светлая и тёмная темы, «уменьшить движение» (статично), подложка под формой (`intensity="subtle"`), 360 px. Тест `starfield-background.test.tsx` проверяет `fixed`/`pointer-events: none`/`z-index`, три слоя и `travelMs`, только `transform`/`opacity` в keyframes, отсутствие JS на кадр, медиа-запрос reduce и паузу по `visibilitychange`.

Статичная картинка при «уменьшить движение» — это те же звёзды с базовой прозрачностью, без дрейфа и мерцания.

**Телефонная обёртка (П10.3, 29.11).** `packages/ui/src/starfield/starfield-background.native.tsx` — вторая половина пары, та же картина на `react-native-reanimated` (в `packages/ui` — `peerDependency` `>=4.7.1`, версия идёт из `apps/mobile`; в пакете ничего не устанавливалось). Компонент — `View` с `position: absolute; inset: 0`, `pointerEvents: "none"` в стиле (проп устарел), `accessibilityElementsHidden` и `importantForAccessibility="no-hide-descendants"` вместо `aria-hidden`, подложка — `{colors.background-space}`; контент экрана стоит выше и остаётся нажимаемым.

- **Движение — на UI-потоке.** Каждый слой — `Animated.View` со своим `withRepeat(withTiming(-720, { duration: travelMs, easing: linear }))`, мерцание — `opacity` трёх перемешанных подгрупп слоя (`withRepeat(…, -1, true)` от 0.55 до 1, длительность — средняя у звёзд подгруппы, старт — средняя фаза). Ни `requestAnimationFrame`, ни `setInterval`, ни замера раскладки в кадре: в JS на кадр не выполняется ничего.
- **Копии плитки.** Поле рендерит `ceil(высота окна / 720) + 1` копий плитки: после прохода на одну плитку картинка совпадает, шва нет при любой высоте, скорость остаётся в px/с. Высота окна читается один раз через `useWindowDimensions` (и при повороте), а не в кадре.
- **Свечение и цвета.** В React Native у `View` нет `box-shadow` и градиентов, поэтому ореол крупной звезды (размер × 4) — второй полупрозрачный круг `{colors.star-glow}` за точкой; точка — `{colors.star}` или `{colors.star-warm}` с базовой прозрачностью звезды. Ни одного захардкоженного цвета.
- **«Уменьшить движение» и пауза.** `useReducedMotion` (системная настройка `AccessibilityInfo.isReduceMotionEnabled`) даёт статичную картинку: анимации не запускаются, смещение 0, прозрачность 1. Проп `reduceMotion` сильнее системной настройки — это переключатель story и тестов. Фон приложения (`AppState` не `active`) отменяет анимации (`cancelAnimation`) и замораживает картинку, возврат — запускает снова; слушатель один и снимается при размонтировании.
- **Каталог и тесты.** Тест `starfield-background.native.test.tsx` подменяет `react-native` и `react-native-reanimated` и проверяет: декоративный слой (`pointerEvents: "none"`, скрыт от диктора, подложка токеном), три слоя и их `travelMs`, девять подгрупп мерцания и их фазы, 80 звёзд × копии плитки с размерами 1–3 px и свечением только у крупных, совпадение картины с ядром по seed, `density`/`intensity`, статику при reduce, паузу и возврат по `AppState`, отсутствие `Math.random`. Story-каталог показывает веб-половину (каталог — react-native-web), телефонная половина описана на той же странице Docs `UI/StarfieldBackground`.

**Подключение (П10.4, 29.11).** Поле живёт в общем каркасе страницы `Screen` (`packages/ui/src/layout.tsx`): `Screen` рисует подложку `$background-space`, кладёт `StarfieldBackground` первым слоем и держит содержимое в слое `position: relative; z-index: 1`. Поэтому фон есть на **всех** экранах приложения (вход, регистрация, сброс, вишлисты, формы, 404) и на публичных Next-страницах `/i`, `/l`, `/unsubscribe` и их 404 — сам web-компонент, без React Native в бандле Next; ни один экран не подключает его руками. Почему не в корневом `_layout.tsx`: навигатор и каркас страницы красят непрозрачный фон, поэтому слой из корня оказался бы под ними; каркас страницы — единственное общее место, которое гарантированно выше подложки и ниже контента на любом маршруте.

- **Формы и админка.** Проп `starfieldIntensity` (`full` по умолчанию) передаётся формой: `AnonymousScreen` (вход, регистрация, сброс пароля) и формы желания (`/gifts/new`, `/gifts/{id}/edit`) ставят `subtle` — звёзды приглушены, поля читаются первыми. Внутренняя админка (`AdminShell`) отключает поле пропом `starfield={false}`: декоративной анимации в CRUD нет. `Screen` без пропов даёт полное поле.
- **Контраст.** Поля и карточки остаются непрозрачными на `$surface`, поэтому текст в них не зависит от фона; текст, лежащий прямо на подложке, проверяет `tokens-contrast.test.ts` — `foreground` и `muted-foreground` на `$background-space` держат не меньше 4.5:1 в обеих темах (в светлой `$background-space` равен бумаге, в тёмной он темнее, и контраст только растёт). Фон не перехватывает клики и фокус (`pointer-events: none`, `aria-hidden`; на телефоне — `accessibilityElementsHidden` и `importantForAccessibility`).
- **Тесты.** `packages/ui/src/screen.test.tsx` проверяет: поле есть под контентом и скрыто от диктора, содержимое в слое `z-index: 1`, `subtle` меняет прозрачность звёзд, `starfield={false}` убирает поле. Публичный каркас проверяет `apps/web/src/components/public-page-frame.test.tsx` (поле в серверном HTML под `main`), админку — `apps/web/src/app/admin/layout.test.tsx` (поля нет), экран входа — `apps/mobile/src/ui/anonymous-screen.test.tsx`.

## App

Приложение Expo: React Native на Android и iOS, react-native-web в браузере, одна кодовая база (AD-17). Токены выше — тема Tamagui в `packages/ui`, общая с Next-страницами (AD-2). Иконки — lucide (`lucide-react-native`): `{spacing.icon-nav}` в навигации (вкладки и боковое меню), `{spacing.icon-inline}` в карточках и кнопках, `{spacing.icon-small}` в pill, чипах и фазе брони *[ASSUMPTION: UX-A15]*. Safe-area insets — `SafeAreaView` / `useSafeAreaInsets` из `react-native-safe-area-context`; в `packages/ui` для них допустима тонкая обёртка без API, env и текстов (уточнение AD-2, DECISION 2026-11-10).

Иконки живут в `packages/ui/src/icons` парой файлов `Name.tsx` (SVG, `color` / `size`) и `Name.native.tsx` (`react-native-svg`), экспорт — из `icons/index.ts` и `src/index.ts`. Набор Story 1.11: `Lock` (замок брони), `Plus` (карточка «+»), `MoreVertical` (меню «⋮»), `Mail` и `MailOpen` (конверт уведомления), `Home`, `Settings` и `ArrowLeft` (навигация и «Назад»); `ChevronRight` — декоративный шеврон строки настроек (CLE-152); плюс прежние `Heart`, `Star`, `User`, `Users`, `Bell`, `Close`, `Search`, `Check`, `CheckCircle`, `CircleAlert`, `AlertTriangle`, `CalendarCheck`, `Eye`, `EyeOff`, `Info`, `Moon`. Новую иконку добавляют только парой по этому образцу; размеры — из `{spacing.icon-nav}` / `{spacing.icon-inline}` / `{spacing.icon-small}`, цвет — `color` (на телефоне `useThemeColor`, потому что наследования `currentColor` там нет).

Этот раздел — расширение спеки: платформенная реализация разделов Layout & Spacing и Components.

### Компоненты на React Native

`TextField` (включая многострочное поле), `PasswordField` и `SearchField` используют системный `TextInput`, чтобы касание открывало клавиатуру с нужной раскладкой. Для номера телефона используется `keyboardType="phone-pad"`. Переход `quick` для рамки применяется только в браузере. В Storybook `UI/TextField` → `Phone` фокус ставится в поле номера на ширине 360 px.

Каждый интерактивный элемент — компонент `packages/ui` (Tamagui; в браузере — настоящий `<button>`/`<a>`) с ролью и подписью (`role`, `aria-label`), зона касания не меньше `{spacing.touch-target}`. Зона набирается `minHeight` / `minWidth` и прозрачным padding вокруг визуала, не `hitSlop`: в react-native-web он не расширяет зону для мыши и касания. Между соседними целями — не меньше 8. Состояния: hover — по разделу Components; pressed — затемнение фона на 8% (Android ripple допустим); disabled — 40% непрозрачности, `aria-disabled` / `accessibilityState.disabled`, элемент остаётся в порядке фокуса, пояснение рядом связано с ним (`aria-describedby`) и не бледнеет; focus (браузер, внешняя клавиатура) — кольцо 2 px `{colors.ring}` с отступом 2 px. Кольцо получают все интерактивные элементы, включая текстовые ссылки «Назад» и пункты меню (`LinkText`, `NavLink`). На телефоне `:focus-visible` не наступает: состояния «последнее взаимодействие было клавиатурой» там нет, поэтому кольцо рисуется по обычному `focus` — внешняя клавиатура и фокус TalkBack/VoiceOver; на вебе кольцо остаётся только на `:focus-visible`, иначе оно появляется от клика мышью.

| Компонент | Анатомия | Размеры и состояния |
|-----------|----------|---------------------|
| **WishCard** (Gift card) | Вертикальная Pinterest-карточка (v8). Сверху — фото-плитка 4:5 на всю ширину, `{rounded.lg}`, тень `card` (в тёмной — блик по верхней грани); `imageUrl` даёт настоящую картинку (`object-fit: cover`), без него — заглушка (тонированная плитка с месяцем, без текста). **Поверх фото снизу** — теги с отступом `$2`: 2 «места», при 3+ — первый тег и «+N»; подложка чипа — `{colors.surface}` 90 % (плашка-слой под текстом, а не прозрачность всего чипа), текст чипа `caption` `muted-foreground`, строка тегов одна и не переносится: длинные теги сжимаются с многоточием, «+N» сохраняет ширину (CLE-150); «Забронирован» — `PhotoOverlay` с замком; у чужого желания в углу — `HeartButton`. Под плиткой на фоне страницы: название (`body-strong`, 2 строки), описание (`body-sm` `muted-foreground`, 2 строки с многоточием), цена (`label` 600), строка брони (`label`) — только у зрителей. «Открыт» не подписывается (D-77); у владельца строки брони нет, забронированное выглядит открытым (D-49). Чипа видимости нет (D-54); OwnerActionLabel не рендерится (D-49). **Структура:** карточка — контейнер без `accessible`; соседние элементы: (1) основная зона — ссылка на `/gifts/{id}` (`<Link asChild>`, в браузере `<a href="/gifts/{id}">`), подпись — фраза из «Доступность»; (2) сердечко у чужого; (3) ⋮. На основной зоне — `accessibilityActions` «Изменить» и «Меню» для VoiceOver/TalkBack | Высота по содержимому. Hover (браузер) — на всей площади карточки: тень плитки `cardHover` и подчёркнутое название, 160 мс (`quick`, D-62), без подъёма текста; под `reduce` — мгновенно. Закрытая — текст `muted-foreground`, pill «Получен»; в ⋮ у владельца — «Вернуть в открытые» (только в окне отмены), «Хочу ещё такой», «Удалить». Текста на фото нет, кроме тегов; полоски «подарено» нет |
| **StatusPill** | Плашка `surface` с рамкой 1 px, точка 6 px цвета статуса и текст `caption` (`muted-foreground`) | `min-height` `{spacing.pill-height}`, padding 0 10. Не нажимается; точку читает не диктор — смысл в слове. Для `открыт` не рендерится (D-77): у зрителей «Забронирован» показывает `PhotoOverlay` с замком, «Получен» — плашка |
| **VisibilityChip** | Иконка `{spacing.icon-small}` + текст `caption` («Все / Друзья / Секрет») | На карточке желания не рендерится (D-54). Видимость меняется в форме желания тремя строками-радио с теми же подписями. Компонент остаётся в пакете для истории; если понадобится показать значение подписью, он не нажимается. `min-height` `{spacing.chip-height}` визуально, зона касания 44 за счёт padding |
| **ReserveButton «Куплю сам»** | `{components.button-reserve}`, на всю ширину на странице желания | На compact на странице желания — прилипает к низу над safe area. При `забронирован` / `закрыт` / «Можно дарить снова» кнопки нет, на её месте строка-пояснение `label` («Уже забронирован», «Уже подарено», «Можно дарить без брони»); фокус после брони переходит на эту строку |
| **ReserveConfirm** | Заголовок `heading` «Забронировать «{название}»?» · поле даты «Подарю до» (`DateField` с `min`/`max`, D-60) · `caption` под датой «Если не продлить, бронь снимется через 7 дней после этой даты» · Switch «Показывать другим гостям, что дарю я» (вкл., D-57) · `caption`-подсказка про этап «Куплено» (без обещания, что бронь не снимется сама) · кнопки «Подтвердить» (reserve) и «Отмена» (ghost). Переключателя «Показать владельцу, что это я» нет (D-49) | Compact — BottomSheet, кнопки во всю ширину, «Подтвердить» сверху. Medium+ — Dialog `{spacing.dialog-width}`, кнопки справа в ряд: «Отмена», «Подтвердить». Если страница желания уже открыта, confirm — обычный слой поверх неё, не второй вложенный. Строка Switch — вся строка нажимается, `min-height` `{spacing.row-height}` |
| **ReservationPhase** | Иконка `{spacing.icon-small}` + текст `label` `{colors.status-reserved}` | Подписи по фазе и роли — одна таблица в `EXPERIENCE.md` → State Patterns → «Подписи брони» (у других гостей этапы «Забронировано» → «Куплено» → «Подарено»; у держателя `AWAITING_*` — «Срок истёк», `GIVEN` — «Подарено»; подписей «ждём ответа владельца» и «Ждёт подтверждения» нет). Флаг «Купил» у держателя — отдельный чип «Куплено» рядом. Срок в прошлом — иконка часов, без красного |
| **OwnerActionLabel** | Полоса accent слева, текст `label`, ниже 1–2 кнопки secondary `min-height` 44 на `{colors.surface}` | **Не используется в MVP (D-49):** владелец не видит бронь и не получает запросов. Компонент остаётся в пакете для истории и не рендерится в карточке владельца |
| **Toast** | Карточка `surface` с рамкой, тенью карточки и иконкой 20 тона: текст `label` (или заголовок `body-strong` + описание), необязательное действие (`button`, `primary`, подчёркнуто, зона 44×44), крестик 16 `muted-foreground`; кольцо фокуса `ring`; у ошибки иконка `destructive`, у `warning` — `warning`. `loading` — спиннер вместо иконки и `aria-busy`; `dismissible=false` — без крестика | Один постоянно смонтированный ToastHost (см. Доступность). Compact: снизу, над вкладками и над прилипшей кнопкой, отступ 8, ширина экрана минус gutter. Medium+: снизу по центру области контента, ширина до `{spacing.dialog-width}`. Длительность: обычный — `max(3000 мс, 60 мс × символ)` (DECISION 2026-11-10: на 1 с короче прежней формулы `max(4 с, 1 с + 60 мс × символ)`; короткое подтверждение не мигает); undo toast «Отменить» — 10 с. Появление и уход — fade до 160 мс (раздел Доступность → Движение). Любой toast на паузе при hover и фокусе; при включённом дикторе toast с действием не скрывается сам. «Нет сети» не скрывается сам, пока его не закрыли или не повторили действие. Один toast за раз, новый заменяет старый |
| **EmptyState** | Заголовок `display-sm`, текст `body` `muted-foreground`, не больше одного CTA primary | По центру области контента, ширина до `{spacing.max-form}`. Иллюстраций в R1 нет |
| **Форма** | Label (`label`) над полем · поле `{components.input}` · подсказка или ошибка `caption` под полем | `min-height` поля 48; фокус — граница `ring` 2 px; ошибка — граница и текст `destructive` + иконка. Обязательное поле — контрастная `*` `{colors.destructive-hover}` (это `tone="destructive"`; 5.45:1 на бумаге) в подписи + `aria-required`; звёздочка `aria-hidden`, на телефоне — слово «обязательно» в имени; необязательное — без пометки «(необязательно)», если в форме есть звёздочки (D-84). Ошибка и подсказка связаны с полем: в браузере `aria-invalid` + `aria-describedby`, на телефоне — в `accessibilityHint` (на iOS ещё `accessibilityValue`). Кнопка отправки внизу формы; на compact — прилипает к низу над клавиатурой. Валюта — нативный `<select>` в браузере, шторка с радио на телефоне, пять кодов. Видимость — три строки-радио с иконкой и пояснением, по умолчанию «Все»; уровни подписаны существительными «Все / Друзья / Секрет» — теми же словами, что «Все / Друзья / Только я» у «Моих дат». У `забронирован` видимость меняется; перед **любым** сужением — нейтральное предупреждение «Кто-то мог уже забронировать или купить этот подарок» (Изменить / Отмена), не зависящее от брони (D-49). «Один раз / Можно дарить снова» меняется и у `забронирован`: бронь не снимается, отдельного попапа нет (D-49). Сам вход в форму правки у открытого не-секретного желания — через то же нейтральное предупреждение. У `закрыт` и в архиве форма read-only, у обоих один `caption` «Архивное желание можно только просматривать.». Кольцо фокуса внутри окна не обрезается контейнером с `overflow`: у внутренней прокрутки отступ ≥ 4 px или кольцо рисуется внутрь (D-84). **Лимиты полей:** название — до 120 символов, описание — до 2000, ссылка — до 2048, свой тег — до 20 (единственный счётчик, «N из 20»), тегов — не больше 5; `maxLength` не ставится — он считает UTF-16 и режет эмодзи, поэтому превышение показывается ошибкой при отправке, а ввод никогда не обрезается молча. **Строка действий на экране правки:** слева «Удалить желание» (destructive), справа «Отмена» и «Сохранить»; деструктивное действие первым — осознанное исключение из правила «деструктивные пункты последними» (оно про меню ⋮ и строку человека, а не про строку формы). На узком экране пара «Отмена»/«Сохранить» переносится под удаление целиком, ничего не обрезается |
| **Поле даты** | Телефон — кнопка `accessibilityRole="button"` с подписью «Подарю до, 4 ноября 2026» и hint «Выбрать дату» → системный выбор (iOS — `display="inline"` в шторке). Браузер — `<input type="date">` с `min` и `max` | Под полем `caption` «Не позже {DD.MM.YYYY}», связанный с полем. Дата вне диапазона — ошибка при отправке «Выберите дату не позже {DD.MM.YYYY}» (DECISION 2026-11-18). **Выравнивание:** поле и кнопка «Сбросить» — одна строка высотой `{spacing.control-height}`; у поля `height` и `lineHeight` равны этой высоте, без вертикальных отступов; текст даты, календарь браузера и кнопка очистки — по центру по вертикали (D-84, п. 23). Если дата обязательная (бронь, продление), у подписи стоит `*`: в браузере — в подписи `DateField`, на телефоне — внутри кнопки (`Button required`), слово «обязательно» — в доступном имени один раз (D-84 п. 16) |
| **Поля входа** | Email и пароль; у пароля кнопка «Показать пароль» 44×44 (`accessibilityLabel`, имя не меняется; состояние «нажато» — `aria-pressed` в браузере и `role="button"` + `accessibilityState.checked` на телефоне, DECISION 2026-11-10) | Вставка не блокируется, CAPTCHA нет. Автозаполнение: email — web `type="email"` + `autocomplete="username"`, RN `autoComplete="email"`, `textContentType="username"`, `keyboardType="email-address"`; пароль при входе — `current-password` / `textContentType="password"`; при регистрации и сбросе — `new-password` / `newPassword`; имя — `name`; ник — `nickname`; телефон — `tel`; ДР — `bday-day` / `bday-month` / `bday-year`. iOS — `webcredentials:` в associated domains; Android — Digital Asset Links. Сброс — ссылкой из письма, без ручного кода |
| **Фото в форме** | Без фото — кнопка secondary «Добавить фото» с иконкой камеры → выбор «Сделать фото» / «Из галереи» (в браузере — выбор файла). С фото — превью 120×120 `{rounded.md}`, рядом «Заменить» и «Убрать» (ghost) | Пока фото ужимается и загружается — превью с индикатором и подписью «Загружаем фото…»; «Сохранить» ждёт загрузку. Ошибка — `caption` `destructive` под превью и «Повторить». Подпись для диктора: «Фото желания. Заменить» |
| **WishPhoto** (фото на странице желания) | `WishPhoto` (`packages/ui/src/wish-photo.tsx`): сверху страницы желания на всю ширину, `{rounded.lg}`, тень `shadow-card`; 4:5 до `{spacing.bp-medium}` и 16:9 от него; без фото — та же заглушка v8, что на карточке (спокойный тон по названию, светлое пятно, месяц, без текста). «Забронирован» у зрителей — `PhotoOverlay` с замком 28 px на самой плитке; владельцу замка нет (D-49). Под фото — **все** теги развёрнуто (без «+N»), затем название, полное описание, ссылка и цена (D-76) | Нажатие — фото на весь экран (только просмотр, закрыть крестиком, Esc, «назад»; когда появится `photoUrl`, ARCH-A18). Кольцо фокуса снаружи; скругление плитки обрезает слой брони по краю картинки, поэтому слой позиционируется от плитки (`position: relative`) |
| **Tag picker** | В форме желания: ряд переключаемых чипов «мечта», «нужно сейчас», «когда-нибудь» + «Свой тег» → поле до 20 символов со счётчиком; не больше 5 тегов | Каждый чип — `checkbox` с состоянием; выбранный — заливка `muted`, граница `border-strong`, галочка. Свой тег добавляется чипом с крестиком «Убрать тег {имя}»: крестик — иконка `Close` `{spacing.icon-small}` (16 px), цвет `{colors.muted-foreground}`, на hover и press `{colors.foreground}`, в зоне 44×44; текстового «×» нет (D-84, п. 17). Ошибка одного тега (длиннее 20, повтор, тега нет в каталоге или он удалён) видна на самом чипе: рамка `{colors.destructive}` 1 px; текст ошибки рендерит экран рядом с рядом чипов, `aria-invalid` и `accessibilityHint` — в дополнение к видимой рамке, не вместо неё. Ошибка числа («тегов больше 5») относится ко всему набору: сообщение выводится под рядом, а группа получает `aria-invalid` и `aria-describedby` — отдельного чипа у неё нет. Старые теги длиннее 20 и наборы из 6+ тегов показываются как есть, но сохранить их нельзя, пока набор не сокращён (D-66, D-83, D-84) |
| **Срок желания** | Поле даты «Убрать в архив после» (необязательно) в форме | `caption` «После этой даты желание уйдёт в архив». Не путать со Сроком брони |
| **Archive section** | У владельца, после «Получено (N)»: свёрнутая секция «Архив (N)» | Карточки как закрытые; в ⋮ — «Вернуть в вишлист» (форма с новой датой или без) и «Скопировать». Зрителям секции нет |
| **BottomSheet / Dialog** | Шторка: ручка 32×4 сверху (декоративная, не фокусируется), заголовок `heading`, видимая «Отмена» или «Закрыть» 44×44, содержимое, кнопки внизу. Диалог: заголовок, крестик «Закрыть», содержимое, кнопки справа | Шторка — compact; диалог — medium и шире. Одновременно не больше одного слоя: confirm и «Сохранить изменения?» внутри диалога — шаг в том же слое (содержимое меняется, фокус на новый заголовок, крестик «Закрыть» и Esc возвращают прежний шаг). Закрываются и системной «Назад» на Android |
| **Badge** | `{components.badge-count}`, число до «99+» | На вкладке, пункте бокового меню, колокольчике. Число входит в подпись элемента («Друзья, 2 запроса») |
| **PersonRow** (строка человека) | v8, вариант A: аватар `{spacing.avatar-md}` (фото или инициалы на `muted`, контрастная обводка 2 px), имя `body-strong` 15/600 и @ник `body-sm` 13/400 — каждая строка в одну линию с многоточием; справа chip, только если он важен (взаимная подписка, ДР), один слот видимого действия-состояния (`action`, например ответ на запрос) и ⋮ 44×44. Список — простой, строки разделены линией `{colors.border}`, без карточек (вариант `row` компонента) | Одна строка во всех списках людей: `/community/friends`, `/following`, `/followers`, `/requests`, `/search`, `/contacts`. Chip и пункты ⋮ — по таблице «Отношение → статус и меню» в `EXPERIENCE.md`. Кнопок в строке нет, кроме ответа на запрос: «принять» — 32 px круг `{colors.primary}` с галочкой, «отклонить» — 32 px круг с крестиком, оба в зоне 44×44 и со своими `accessibilityLabel`; это слот `action`, один слот видимого действия-состояния. Вся строка, кроме действия и ⋮, — ссылка на `/u/{ник}`; действие и ⋮ — соседи ссылки, не её потомки, поэтому нажатие на них не открывает профиль. На узкой ширине (до 600 px) слот `action` уходит отдельной строкой под ссылку, с отступом `{spacing.avatar-md}` + 8 px — по тексту имени, а не под аватар; ⋮ остаётся справа в первом ряду, а имя и ник не сжимаются меньше 96 px и заканчиваются многоточием. От 600 px действие, чип и ⋮ стоят в одной строке со ссылкой; у исходящего запроса чип «Ожидает ответа» высотой `{spacing.control-height}` — как кнопки строки. Пункта «Открыть профиль» в меню нет: строка уже ссылка. Чипа «Это вы» нет: себя в списках не показываем. **Поиск и контакты (CLE-153/П5.6):** `/community/search` и его подстраница `/community/contacts` несут ту же строку `NavTabs` со счётчиками (у контактов активен «Поиск»); под результатом поиска кнопок нет — приглашение «Позвать в друзья», «Отменить», «Принять приглашение» / «Отклонить», «Подписаться» / «Отписаться», «Удалить из друзей» (с confirm) и «Заблокировать» живут в `⋮` по таблице отношений, а выключенный пункт несёт причину «Можно снова через N ч». Чипы строки поиска — «Отклонено», «Ожидает ответа» (высотой `{spacing.control-height}`) и «Друзья»; чипов «Зовёт в друзья», «Это вы» и подписки нет. Пункт «Найти знакомых» ведёт на `/community/contacts`. Меню ⋮: на compact — шторка снизу с именем в заголовке, от medium — выпадающее меню `{components.user-menu}`; деструктивные пункты (`destructive`) — последними, после разделителя |
| **Личные данные** | `/settings/personal`: аватар-кружок с инициалами (`{spacing.avatar-lg}`, фото — позже), имя, ник, email только для показа, `BirthdayPicker` (день и месяц), отдельное необязательное поле «Год рождения» (список с поиском, от текущего года до 1900), пол, страна, «Обо мне», три радио-строки «Кто видит мои данные» («Никто / Друзья / Все», `ChoiceList variant="row"`: точка выбора, подпись, выбранная — заливка `muted` и рамка `primary`) и подсказка под группой: день рождения без года, пол, страна, «О себе», напоминание друзьям о ДР, отдельная видимость «Моих дат»; внизу «Удалить аккаунт» (destructive) | Правка — только здесь (D-72, D-73, D-74). Публичный вид — `/u/{ник}`: шапка с аватаром, именем, ником, «О себе», ДР (если разрешено) и меню `⋮` (у себя «Редактировать» → `/settings/personal`, «Скопировать ссылку на вишлист» и «Скопировать ссылку-приглашение»); чипа «Это вы» и повтора «Зовёт в друзья» нет; ниже желания. Подборок в настройках нет — они на главной |
| **BirthdayPicker** | Кнопка-поле «День рождения» показывает фразу значения («29 февраля») или пустую подпись; по нажатию — `Dialog` с месяцами-чипами и, после выбора месяца, днями-чипами, **без года**: в феврале 29 дней. «Готово» (только при выбранной паре) и «Очистить» (только при сохранённом значении); смена месяца сбрасывает несуществующий день. Под ним — отдельное поле «Год рождения», необязательный список годов с подсказкой «Год никому не показываем. Он может понадобиться для возрастных ограничений» | `/settings/personal`. Осознанное исключение из правила «системный выбор даты» (D-73): системные выборщики требуют год. Одна группа радиокнопок на месяц и одна на день: Tab + Enter, как в браузере, так и на телефоне |
| **NotificationRow** | `{components.list-row}`: **аватар/инициалы человека** `{spacing.avatar-md}` с контрастной обводкой вместо иконки «люди» · текст `body` (до 3 строк) · время `caption` · кнопки действий secondary ниже текста; индикатор прочитанного — конверт `Mail` (`{colors.primary}`) / `MailOpen` (`{colors.muted-foreground}`) `{spacing.icon-small}` | Непрочитанная — закрытый конверт и текст `body-strong`; подпись для диктора начинается с «Новое», конверт `aria-hidden` и не нажимается (D-79). Аватар декоративный (`aria-hidden`): имя уже есть в тексте уведомления; инициалы — из имени, не из ника. Уведомление без человека (желание, бронь, срок) оставляет значок раздела. Устаревших запросов владельцу о брони нет (D-49); уведомления держателя — с действиями по фазе. Нажатие по строке — страница желания или `/u/{ник}` человека |
| **ReservationCard** | `{components.reservation-card}`: карточка на основе WishCard. Фото-плитка 4:5, поверх фото вместо тегов — чип-дата «до DD.MM.YYYY» и сердечко; название 2 строки, описание 2 строки, цена (`label`), подпись этапа («Срок истёк», «Подарено»; нормальный этап не подписан) и чип «Куплено» после «Купил»; под карточкой — «для @{ник}» `caption` со ссылкой на `/u/{ник}`, ниже — одно видимое действие «Снять бронь», в `⋮` — «Купил», «Подарил», «Продлить до…», Switch «Показывать другим гостям, что дарю я» (пункт меню: меняет значение на месте, меню не закрывает) (D-56, D-57, D-80) | «Мои брони». Окна брони и продления используют `DateField` с `min`/`max` (D-60); под датой в окне продления — `caption` «Если не продлить, бронь снимется через 7 дней после этой даты». «Купил» и «Подарил» — `ConfirmDialog` «Отменить будет нельзя», необратимы на сервере; после отметки «Купил» пункта в меню нет, а на карточке — чип «Куплено». Описание и цена — текущие данные желания и только пока оно доступно держателю (`canOpenGift = true`); без цены, если её нет. `photoUrl` пока `null` у всех — заглушка `PhotoPlaceholder` (D-64). Без тегов и остальных желаний (A-14, AD-7). Видна только держателю: владелец бронь не видит (D-49) |
| **CollectionCard** | `{components.collection-card}`: обложка 3:4 `{rounded.lg}` с тенью карточки, под ней название (`heading`, Lora) и число идей (`caption`), текст никогда не на фото | Нажатие — подборка; идеи внутри — карточки WishCard (2/2 строки, теги на фото) с сердечком, нажатие — страница идеи `/collections/{id}/items/{itemId}`. Кнопки «Добавить в мой вишлист» нет (D-75) |
| **PartnerStoreCard** | `{components.partner-store-card}`: обложка 16:9, знак магазина в круге на её нижней грани, название, категория, промо-чип (фиолетовый, не жёлтый). Текст никогда не на фото; без обложки — монограмма магазина на спокойном тоне | Слот ленты магазинов-партнёров на главной (D-70); пока партнёров нет, лента и место под неё не показываются |
| **PartnerStoreRail** | Заголовок `heading`, метка «Партнёры» с «i», ссылка «Все», ниже — горизонтальная лента карточек с отступом `{spacing.page-gutter}` | Единственный горизонтальный слайдер дизайна; желания так не листаются |
| **Мелкие элементы** | Switch — трек 52×32, бегунок 28 светлый в обеих темах, вся строка нажимается. Avatar — круг `{spacing.avatar-sm}` / `-md` / `-lg`, фото или инициалы на `muted` (`muted-foreground`, 5.9:1), **контрастная обводка 2 px** (`{colors.surface}` + `{colors.border-strong}`), точка статуса с кольцом цвета фона. Skeleton — блоки `muted` по форме карточки. `NavTabs` (ссылки-разделы) — текст `label`, активная — заливка `{colors.muted}` и вес 600, без нижней полосы, счётчик справа; подчёркивания и синей полосы нет (D-68, D-84). OverflowMenu ⋮ — иконка `MoreVertical` 16 px в кнопке 44×44, меню `{components.user-menu}`. SearchField — поле с иконкой лупы и крестиком «Очистить». Chip «Куплено» и chip отношения («Друзья», «Ожидает ответа», «Вы подписаны», «Подписан на вас», «Взаимная подписка») — как нейтральный чип: фон `muted`, текст `muted-foreground` (5.9:1); у «Ожидает ответа» высота как у кнопки. В списке, где отношение и так ясно («Друзья», «Я подписан»), chip не повторяется. Свёрнутая секция «Получено (N)» / «Уже подарено» / «Архив (N)» — заголовок-кнопка `heading` с шевроном, `aria-expanded` | Зона касания у всего нажимаемого — 44×44; кольцо фокуса не обрезается контейнером с `overflow` (внутренний отступ ≥ 4 px или кольцо внутрь) |

### Главная `/` (ред. 2026-11-29, D-70, CLE-152)

Длинная страница-витрина, прокручивается целиком: строка бренда; «Привет, {имя}» (`heading`, `h1`) и колокольчик уведомлений в одной строке; секция «Подборки» (`h2`) — превью до шести `CollectionCard` в общей сетке 2/3 и ссылка «Все подборки» → `/collections`; секция «Идеи для вас» (`h2`) — первые идеи самых новых опубликованных подборок: `WishCard` с фото или заглушкой, название и описание по две строки и сердечко поверх фото; нажатие на карточку — страница идеи `/collections/{id}/items/{itemId}`, сердечко — форма `/gifts/new?from=collection-item:{id}&collectionId={id}` (D-75).

Слота партнёров, скидок, фактов и иллюстраций нет: `PartnerStoreRail` и место под него не показываются, пока нет партнёров (решение 6). Пустой ответ не рисует пустой блок: нет подборок — нет секции «Подборки», нет идей — нет «Идей для вас»; остаётся приветствие. Ошибка чтения — строка «Не получилось загрузить» и «Повторить», скелет — карточки той же сетки. Приветствие берёт первое слово имени, пустое имя заменяется ником.

### Настройки `/settings` (ред. 2026-11-29, D-72, CLE-152)

Переключатель «Тёмная тема» оформлен общим `Switch`. Выбранная палитра применяется к экранам Expo, звёздному фону, диалогам и меню, а также к строке состояния на телефоне. В браузере по палитре окрашиваются встроенные элементы управления и поддерживаемая панель браузера.

Хаб — не форма: одна карточка-список из пяти строк-пунктов, каждая своей страницей. Строка — вся площадь, высота `{spacing.row-height}`, подпись `button`; у строки-страницы справа декоративный шеврон `ChevronRight` 16 px (`{spacing.icon-small}`, `{colors.muted-foreground}`), у него нет собственной подписи. Внутренние строки — настоящие ссылки со своим адресом (`<a href>`, без подчёркивания и браузерного цвета, D-84 п. 25), «Выйти» — последняя destructive-строка после разделителя, без шеврона (D-84 пп. 3, 21). Карточка скруглённая и обрезает содержимое, поэтому у неё внутренний отступ 4 px: кольцо фокуса строки не срезается (D-84 п. 1).

| Строка | Адрес и что открывает |
|--------|------------------------|
| Личные данные | `/settings/personal`: аватар, имя, ник, email, «О себе» и «Кто видит мои данные»; внизу destructive «Удалить аккаунт» (см. «Личные данные») |
| Мои даты | `/settings/dates`: список личных дат и форма (Story 7.5); на своей странице блок не повторяет заголовок «Мои даты» — его уже называет `h1` |
| Параметры приложения | `/settings/app`: сначала `Switch` «Тёмная тема», затем «Не показывать в поиске», «Заблокированные», каналы уведомлений и часовой пояс |
| Написать в техподдержку | `mailto:` из `AUTHOR_MAILTO`; тема — `authorMailto("{brand} {version}")`, версия из `currentAppVersion()`; без версии тема называет только продукт. Открывает почтовый клиент, отказ клиента ничего не ломает |
| Выйти | завершает сессию и уводит на вход с возвратом в `/settings`; ошибка остаётся тостом на странице |

Подборок и профильных полей в хабе нет (они на главной и в «Личных данных»); каждая подстраница повторяет строку «Назад» и `h1` своим именем. Старые `/profile`, `/friends`, `/search` и `/friends/contacts` — редиректы на `/settings/personal`, `/community/friends`, `/community/search` и `/community/contacts` (Story 6.9, CLE-152/П4.6): в приложении их экраны — только `LegacyRedirect`, а прямые заходы и старые письма Next.js переводит в `next.config.ts` с сохранением запроса.

### Навигация приложения

Рев. 2026-11-29 (D-69). Пять разделов и колокольчик. Поиска в навигации нет: он живёт внутри «Сообщества» (`/community/search`); «Друзья» — свой круг. Навигация есть на всех экранах вошедшего, включая формы и страницу желания; на экранах без входа её нет (D-50). Пока чтение сессии не удалось, навигации тоже нет: на экране только «Нет связи с сервером» с «Повторить», а после успешного повтора рамка возвращается (CLE-161).

| Раздел | Compact / medium | Expanded и шире |
|--------|------------------|-----------------|
| Главная `/` | вкладка-иконка (дом), подписи нет | пункт бокового меню: иконка + «Главная» |
| Мой вишлист `/u/{мой ник}` | вкладка-иконка (вишлист) | пункт: иконка + «Мой вишлист» |
| Сообщество `/community/friends` (badge входящих) | вкладка-иконка (люди) с badge | пункт: иконка + «Сообщество», badge справа |
| Мои брони `/reservations` | вкладка-иконка (бронь) | пункт: иконка + «Брони» |
| Настройки `/settings` | вкладка-иконка (шестерёнка) | пункт: иконка + «Настройки» |
| Уведомления (badge) | колокольчик справа в шапке корневых экранов | пункт меню с badge |

- **Шапка (compact/medium):** `{components.app-header}`. Заголовок экрана по правилу платформы: iOS — по центру, Android и браузер — слева. Назад — стрелка слева на вложенных экранах. На корневых экранах справа колокольчик.
- **Нижние вкладки:** `{components.tab-bar}` + safe area снизу; **только иконка** `{spacing.icon-nav}`, без подписи — иконки понятны без неё, подпись остаётся для диктора (`aria-label`, например «Сообщество, 2 запроса»). Активная — заливка `{colors.muted}` (или `accent-soft`) и иконка `{colors.primary}` (подписи у вкладки нет, поэтому веса у неё тоже нет; у пункта бокового меню вес 600 остаётся); **нижней полосы 3 px нет** (D-69, D-84). Остальные — `muted-foreground`. Видны на всех экранах вошедшего, включая формы и страницу желания с прилипшей «Куплю сам» (D-50). На экранах без входа вкладок нет.
- **Боковое меню (expanded+):** `{components.sidebar}`. Сверху логотип (`BRAND_NAME`, `display-sm`). Пункты `{components.nav-item}`: **иконка `{spacing.icon-nav}` + подпись `label`**, badge справа. Секция «Недавние вишлисты» (заголовок `caption` прописными, 2–5 строк: Avatar `{spacing.avatar-sm}` + имя + @ник). Внизу — карточка пользователя (Avatar, имя, @ник) → `{components.user-menu}`: email, «Личные данные» (`/settings/personal`), «Мой вишлист» (`/u/{ник}`), «Настройки», «Написать в техподдержку», разделитель, «Выйти» (`destructive`). Активный пункт — заливка `{colors.muted}`, текст 600 и иконка `{colors.primary}`; **полосы 3 px слева нет** (D-69, D-84).
- **Аноним** (вход, регистрация, сброс пароля): без вкладок и меню. Логотип сверху, форма по центру шириной до `{spacing.max-form}`, внизу ссылка «Написать в техподдержку».
- **Футер:** «Написать в техподдержку» — только на экранах без входа и на Next-страницах; в футерах экранов вошедшего ссылки нет, она живёт строкой в хабе `/settings` (D-53, D-72).

### Точки перехода

*[ASSUMPTION: UX-A12]* Ширина окна, а не тип устройства: планшет в портрете попадает в medium, iPad в альбомной ориентации и браузер на ноутбуке — в expanded.

| Класс | Ширина окна | Где бывает | Раскладка |
|-------|-------------|------------|-----------|
| **compact** | < `{spacing.bp-medium}` | телефон; узкое окно браузера | Нижние вкладки, одна колонка, шторки снизу, «Куплю сам» прилипает к низу |
| **medium** | от `{spacing.bp-medium}` до < `{spacing.bp-expanded}` | планшет в портрете; телефон в альбомной; среднее окно | Нижние вкладки; сетка карточек; диалоги по центру; правой колонки нет |
| **expanded** | от `{spacing.bp-expanded}` до < `{spacing.bp-wide}` | планшет в альбомной; ноутбук | Боковое меню; сетка карточек; диалоги по центру |
| **wide** | ≥ `{spacing.bp-wide}` | монитор, ноутбук с большим окном | Боковое меню; в браузере — правая колонка `{spacing.right-column}` с подсказкой установить приложение, пока её не закрыли; сетка карточек |

Колонок карточек всегда **две** до точки `{spacing.bp-expanded}` и **три** от неё, с промежутком `{spacing.grid-gap}`; `{spacing.card-min}` больше не решает число колонок — карточка Pinterest узкая по замыслу. На вебе число колонок задаёт медиазапрос окна (Tamagui-ключ `expanded`), на телефоне — ширина области контента (`cardGrid`): окно − safe-area − `{spacing.page-gutter}` по краям, не шире `{spacing.max-wide}`. Примеры: 360 и 600 → 2; 768 и 1023 → 2; 1024 → 3; 1280 и 1440 → 3. Правая колонка (wide) пока только в макете: у телефона её нет, поэтому оба расчёта совпадают.

Порядок карточек в DOM и для диктора — по строкам слева направо, как визуально; masonry и CSS `order` запрещены. Сетка — `role="list"`, карточка — `listitem`. Списки строк (друзья, брони, уведомления, поиск) остаются одной колонкой шириной до `{spacing.max-content}`.

**Сетка без «прыжков» (ред. 2026-11-29, D-84 п. 18).** В веб-сборке сетка карточек — **CSS grid** (`CardGridList`): `display: grid; grid-template-columns: repeat(N, minmax(0, 1fr)); gap: {spacing.grid-gap}`, где N — 2 или 3 по правилу выше. Ширина карточки в пикселях из JS не подставляется: число колонок меняет только медиазапрос (`media`-ключ Tamagui), поэтому плавный ресайз и серверный рендер не дают «мигания» и переноса последней карточки. Карточка занимает всю ячейку (`width: 100%`); скелеты загрузки (`LoadingCards`) стоят в той же сетке. У прокрутки страницы — `scrollbar-gutter: stable`, чтобы появление полосы прокрутки не меняло ширину области контента. На телефоне остаётся прежний расчёт числа колонок; внешний вид карточки тот же. Значение `grid-template-columns` задаётся объектом `{ default, expanded }` — это медиа-значение Tamagui (ключи `media`), а не состояния анимации `{ enter, exit }`: тесты `apps/mobile/src/ui/card-grid-list.test.tsx` и `packages/ui/src/loading-cards.test.tsx` читают сгенерированный CSS и требуют базовое `repeat(2, minmax(0, 1fr))`, правило `@media (min-width: 1024px)` с `repeat(3, minmax(0, 1fr))` и отсутствие строки `[object Object]`.

**Друзья на широком экране (вариант D).** От `wide` экран «Друзья» — две панели: слева список с сегментами, поиском, запросами и строками (ширина 320), справа — шапка выбранного друга и его вишлист сеткой в три колонки. Раскладка есть в пакете (`FriendsTwoPane`, презентационная: обе панели передаёт экран); сам экран пока однопанельный, потому что вишлист выбранного друга — отдельный запрос, а не только раскладка (подключение — вместе с данными друзей).

**Реализация раскладки** (DECISION 2026-11-10, сетка — ред. 2026-11-29). Сетка карточек уже на Tamagui `media`: на вебе `CardGridList` — настоящий CSS grid с ключом `expanded`, `LoadingCards` кладёт скелеты в ту же сетку, а `PageScroll` держит `scrollbar-gutter: stable`; пиксельную ширину карточки считает только телефон (`cardGrid`, перенос строкой). Остальные раскладки (боковое меню, правая колонка, ширина области контента) ещё сравнивают ширину окна в JS: `media` не знает safe-area insets, ширины бокового меню и правой колонки, поэтому математика `cardGrid` остаётся источником числа колонок для телефона и точкой сверки для веба. Целевое состояние — все раскладки на `media`, чтобы ресайз окна и серверный рендер вели себя одинаково. Перевод поэтапный, по одному экрану: первыми переводятся экраны без меню и правой колонки — анонимные экраны, «Настройки», состояния загрузки и ошибки.

### Широкий экран

От expanded приложение — не растянутый телефон:

- **Боковое меню вместо нижних вкладок.** Шапки с колокольчиком нет: заголовок экрана (`heading`) — над контентом, уведомления — пункт меню.
- **Сетка карточек.** «Мой вишлист», чужой вишлист, профиль и подборки показывают карточки сеткой (правило колонок выше). Первая карточка своего вишлиста — «+» (`AddCard`, D-84 п. 14), отдельной кнопки «Добавить желание» в шапке и в пустом состоянии нет. Действия владельца — «Редактировать», «Скопировать ссылку», «Скопировать ссылку-приглашение» — за одной кнопкой `⋮` в шапке рядом с заголовком экрана (D-71, П4.2); строки кнопок над сеткой нет, поэтому шапке нечего переносить и нечего обрезать на узком окне.
- **Правая колонка (wide, только браузер).** `{components.right-column-card}`, прокручивается вместе со страницей. В пилоте в ней одна карточка — подсказка «Установите приложение»; закрыли подсказку — колонки нет, сетка занимает место. В приложении на планшете колонки нет. Есть только на корневых экранах (Вишлист, Друзья, Поиск, Брони, Уведомления, чужой вишлист); на формах, в настройках и на странице желания её нет. Landmark `complementary`. «Ближайшие даты» отложены (UX-A16) — когда вернутся, встанут сюда первой карточкой.
- **Диалоги по центру.** Confirm брони, подтверждения, форма желания — Dialog `{spacing.dialog-width}` (форма — до `{spacing.max-form}`). Страница желания — обычный экран, а не диалог (D-63); на medium и шире контент до `{spacing.max-content}`. «Назад» браузера возвращает к списку с той же прокруткой, а кнопка «Назад» на самой странице называет и открывает список-источник: «Назад к списку желаний» владельца (`/u/{ник}`, публичный список по ссылке — `/wishlist/{token}`) или «К броням» из «Моих броней» (D-78, `docs/ui-rules.md` п. 13).
- **«Куплю сам»** — кнопка на странице желания, не открывает слой. На широком окне не прилипает.
- **Подсказка «Установите приложение»** (только браузер, UX-DR11): `{components.install-hint}` — иконка телефона, текст «Установите приложение: поиск друзей по контактам», ссылка «Google Play» (и «App Store» при `IOS_APP_PUBLISHED`), крестик. Место — одно правило для всех ширин: на wide — в правой колонке; на compact, medium и expanded — карточкой вверху `/community/contacts` («Найти знакомых») и вверху `/settings`. Других мест нет. Крестик «Закрыть подсказку» 44×44; после закрытия фокус — на следующий элемент экрана, подсказка больше не показывается в этом браузере. В приложении на телефоне её нет.

### Мышь и клавиатура в браузере

- **Hover** (только при указателе, `@media (hover: hover)`): карточка — граница `primary`; пункт меню — фон `{colors.muted}`; кнопка — затемнение 8% (`primary-hover`, `accent-hover`, `destructive-hover` из раздела Colors), secondary — фон `{colors.accent-hover}`, outline — граница `{colors.foreground}` и фон `{colors.muted}`, ghost — фон `{colors.muted}`; у поля темнеет рамка, у чипов, ⋮ и toast вид не меняется, только курсор-указатель. Ничего не прячется за hover: все действия видны и на касании. Пункт меню (боковое меню и навигация) — настоящая ссылка с `hover:`-фоном и кольцом фокуса, а не текст без состояния.
- **Видимый фокус:** кольцо `{colors.ring}` 2 px с отступом 2 px на всём интерактивном — кнопках, полях, чипах, карточках, пунктах меню и текстовых ссылках (`LinkText`, `NavLink`), в браузере только при навигации с клавиатуры (`:focus-visible`). Отступ — цвет фона под элементом, без него кольцо вокруг primary-кнопки не видно. В Android/iOS с внешней клавиатурой — то же кольцо, но по состоянию `focus`: `:focus-visible` в React Native не наступает; кольцо на клик мышью включается только на вебе.
- **Кольцо фокуса в контейнерах:** кольцо рисуется снаружи поля, поэтому контейнер с `overflow: hidden/auto`, внутри которого есть поля и кнопки, держит внутренний отступ ≥ 4 px (2 px кольца + 2 px отступа) или рисует кольцо внутрь (`outline-offset` отрицательный). В `packages/ui` это `ringInset` (`src/ring-inset.ts`): прокрутка окна-деталей берёт `ringInsetStyle` — отступ плюс отрицательный margin, чтобы вёрстка не сдвинулась; скруглённые карточки списков — `padding={ringInset}`. Диалог по центру и шторка не обрезают тело, поэтому им отступ не нужен. Тест — `layer-focus-ring.test.tsx` (D-84, `docs/ui-rules.md` §1).
- **Фокус не перекрыт (2.4.11):** прокручиваемая область получает `scroll-padding-bottom` / `contentInset` = высота прилипших элементов (вкладки, «Куплю сам», кнопка формы, toast) + 8; элемент в фокусе докручивается в видимую зону (`scrollIntoView({block: 'nearest'})`). Если высота окна < 480 CSS px, шапка, «Куплю сам» и кнопка формы не прилипают и идут в потоке.
- **Порядок Tab:** ссылка «Перейти к содержимому» (первая, видна при фокусе; на всех ширинах и на Next-страницах) → боковое меню сверху вниз → заголовок и кнопки экрана → карточки слева направо, сверху вниз (внутри карточки: основная зона → ⋮) → правая колонка. На compact в браузере: «Перейти к содержимому» → шапка → контент → вкладки.
- **Клавиши:** Enter/Space — нажатие; Space — переключатель; стрелки — в меню, радио-группе и сегменте «Друзья · Подписки · Запросы»; Enter в форме — отправка, кроме многострочного поля.
- **Esc** закрывает верхний слой: меню, шторку, диалог; внутри диалога сначала возвращает прежний шаг. Со страницы желания «назад» возвращает к списку. Фокус возвращается на элемент, который открыл слой, а если его уже нет — по правилу «Куда уходит фокус» в разделе Доступность. Черновик формы при Esc не теряется: если есть изменения — шаг «Сохранить изменения?» с «Сохранить» (сохраняет и уводит; при ошибках форма остаётся с ошибками), «Не сохранять» (уводит без сохранения) и крестиком «Закрыть» (Esc и клик по scrim — то же).
- **Фокус в слое:** при открытии диалога или шторки фокус на заголовке, Tab не выходит за пределы слоя.
- Своих сочетаний клавиш в R1 нет.

### Доступность

- **Браузер:** WCAG 2.2 AA для веб-сборки приложения и Next-страниц. Контраст — раздел Colors. Цель нажатия не меньше 24×24 по 2.5.8; у нас везде 44×44. Фокус не перекрыт — механизм в «Мышь и клавиатура».
- **Язык и заголовки страниц:** `<html lang>` = текущий язык (в пилоте `ru`) — в `app/+html.tsx` (expo-router) и `app/layout.tsx` (Next). `document.title` на каждом маршруте — «{Экран} — {BRAND_NAME}», у детали — «{название} — {BRAND_NAME}» (expo-router `Head`, Next `metadata`). После перехода фокус — на `h1` (`tabIndex=-1`), без дублирования live-регионом.
- **Landmarks и заголовки:** шапка — `banner`, меню и вкладки — `nav`, область контента — `main`, правая колонка — `complementary`. `h1` — экран; `h2` (`role="heading"`, `aria-level={2}`) — секции («Получено (N)», «Архив», «Недавние вишлисты»), карточки правой колонки, заголовки диалогов и шторок. В react-native-web `accessibilityRole="header"` по умолчанию даёт `h1`, поэтому уровень задаётся явно.
- **Куда уходит фокус, если открывший элемент исчез** (закрыли желание, приняли запрос, удалили карточку, забронировали, закрыли подсказку): (а) на «Отменить» в toast, если оно есть; иначе (б) на элемент, который его заменил (строка-пояснение вместо «Куплю сам», pill нового статуса); иначе (в) на следующий элемент списка, если его нет — на предыдущий; иначе (г) на `h1` экрана. Фокус никогда не уходит на `body`.
- **ToastHost:** постоянно смонтирован, два региона — вежливый и срочный. Браузер — `role="status"` и `role="alert"` (в DOM до появления текста); Android — `accessibilityLiveRegion` на хосте; iOS — ещё `AccessibilityInfo.announceForAccessibility`. Длительность и пауза — строка Toast выше.
- **Android и iOS:** у каждого интерактивного — `accessibilityRole`, `accessibilityLabel`, состояние (`accessibilityState`: selected, checked, disabled, expanded). Порядок TalkBack/VoiceOver совпадает с визуальным. Основная зона карточки читается одной фразой: «{название}, {цена}, {статус}, {теги}, {строка брони — только у зрителя}»; у открытого желания слова статуса в фразе нет (D-77), у забронированного — «Забронировано»; у владельца строки брони нет (D-49) и видимости на карточке нет (D-54); превью фото в карточке декоративное (`accessible={false}`, `alt=""`), потому что название уже прочитано; ⋮ — отдельный соседний элемент (см. WishCard). Ориентация не блокируется: `app.json` → `"orientation": "default"`.
- **Касание:** не меньше `{spacing.touch-target}` × `{spacing.touch-target}` на всех платформах; между соседними целями не меньше 8.
- **Движение** (DECISION 2026-11-10; уточнение 2026-11-26, D-62). Пресеты длительности — `quick` 160 мс и `medium` 240 мс (`packages/ui/src/animations.ts` и `animations.native.ts`). Шторка — сдвиг и fade **до 200 мс** (`quick`) на вебе и на телефоне: длительность задаётся явно, потому что нативный `Sheet` без `transition` берёт пружину ~0.5–0.8 с. Диалог и toast — fade `quick` при появлении и уходе. Смена цвета, тени и прозрачности на hover и press — `quick` 160 мс у **всех** нажимаемых элементов; у карточки желания ховер работает на всей площади (тень плитки + подчёркнутое название); крупных движений нет: ни параллакса, ни scale больше 1.02, ни авто-анимаций, ни confetti. Скелетон статичный и в любом случае не мерцает дольше 5 с. **Правило:** все `transition` и анимации гейтятся «уменьшить движение» — в браузере `prefers-reduced-motion: reduce`, на телефоне `AccessibilityInfo.isReduceMotionEnabled`; в Tamagui это один медиа-ключ `reduce` (`media: { reduce: { prefersReducedMotion: "reduce" } }`), который читает обе платформы: веб — `window.matchMedia`, телефон — `@tamagui/react-native-media-driver` поверх `AccessibilityInfo`. Под `reduce` сдвиг, scale и смена раскладки выключаются, у слоёв остаётся только fade непрозрачности до 100 мс, hover и press меняют цвет мгновенно, индикатор ожидания у busy-кнопки не вращается (ожидание объявляется `aria-busy`).
- Смысл не передаётся одним цветом: pill — словом, видимость в форме — словом и иконкой, ошибка — текстом.

## Next-страницы

Next.js + компоненты `packages/ui` с серверным рендером: CSS приходит в HTML первого ответа. Шрифты — Lora и Manrope через `next/font` с подмножествами `cyrillic` и `latin`. `lang` страницы — язык страницы, не жёстко `ru`. Своего UI вошедшего пользователя здесь нет (AD-17): вошедшего каждая страница передаёт в приложение.

Общий каркас `/l`, `/l/{token}/{giftId}`, `/i`, `/unsubscribe`: `{components.next-header}` — полоса шапки на всю ширину окна с тем же gutter `{spacing.page-gutter}`, что и контент, **не в колонке контента**: колонка ограничена `{spacing.max-wide}` и центрируется, поэтому внутри неё «Войти» уезжает от правого края широкого окна. Логотип (`BRAND_NAME`, `display-sm`) слева; справа «Войти» (ghost) там, где вход уместен; на `/i` «Войти» прижат вправо (D-84 п. 25). Любая ссылка-кнопка (кнопка `Button` с `href`, в браузере — настоящий `<a>`) на Next-страницах и в приложении не получает браузерных стилей ссылки: без подчёркивания и без цвета `:link`/`:visited`/`:active` (в том числе красного на нажатии), цвет и состояния — только из токенов варианта. Контент по центру, gutter как в приложении, без бокового меню; внизу футер со ссылкой «Написать в техподдержку» (D-53). Сначала телефон (UX-DR10): первый показ — серверный HTML, без загрузки приложения. Доступность — как в приложении: `lang="ru"`, ссылка «Перейти к содержимому», `main`, `h1`. Заголовки страниц: «Вишлист {имя} — {BRAND}», «{Желание} — {BRAND}», «{Имя} приглашает в друзья — {BRAND}», «Отписка — {BRAND}», «Список не найден — {BRAND}», «Страница не найдена — {BRAND}» (корневой 404).

| Страница | Вид | Действия |
|----------|-----|----------|
| **`/l/{token}`** — вишлист по ссылке | Имя владельца `display-sm`, @ник `caption`. Карточки — тот же Gift card, только желания «всем», без чипа видимости и без счётчика скрытых. Карточка ведёт на `/l/{token}/{giftId}` (D-63). Одна колонка до 600 px, дальше сетка до 3 колонок (`card-min`), ширина до `{spacing.max-wide}`. `h1` — имя владельца. Пусто — EmptyState «Пока нет открытых желаний». Невалидный токен или Block — «Список не найден» | **«Куплю сам»** у единичного открытого желания на странице желания — ссылка `<a>` (`aria-label="Куплю сам: {название}"`, видимый текст тот же) → переход в приложение: без сессии — экран входа приложения с возвратом на этот вишлист и открытым confirm этого желания; «Зарегистрироваться» там же, дружба не создаётся. Есть сессия — сразу экран вишлиста в приложении. Сейчас публичные ссылки открываются в браузере. Открытие в установленном приложении запланировано отдельной поставкой Раунда 1 по CLE-108 (D-65). Мета-теги превью: имя владельца и бренд, без названий и фото желаний. Фото на карточках `/l` — только у желаний «всем» |
| **`/l/{token}/{giftId}`** — желание по ссылке | Серверная страница одного желания: сверху фото-плитка `WishPhoto` (та же заглушка, 4:5 / 16:9), под ней все теги, затем название, описание, цена, ссылка и статус; имя владельца и @ник сверху; те же правила доступа, что у `/l`. Бронь — замком на фото, «Получен» — плашкой (D-76, D-77). Невалидный token, чужое/скрытое желание и Block — тот же not-found UI, без различий | «Куплю сам» ведёт на вход приложения, как на `/l`. Отдельной кнопки «Поделиться желанием» нет (D-63) |
| **`/i/{token}`** — приглашение | `{components.next-panel}` по центру: Avatar `{spacing.avatar-lg}`, «{Имя} приглашает вас в друзья» (`display-sm`, `h1`), текст `body` — что даст дружба | Primary «Принять приглашение» → регистрация в приложении с токеном; ghost «У меня уже есть аккаунт» → вход. С сессией — сразу экран приложения «Добавить {имя} в друзья?». Невалидный токен и Block — «Приглашение не найдено». Состояния вошедшего (своя ссылка, уже друзья) — в приложении, `EXPERIENCE.md` → Flow 15 |
| **`/unsubscribe/{token}`** | `next-panel` по центру, без «Войти»: «Вы отписались от {тип писем}» (`heading`, `h1`), пояснение `body` | Secondary «Вернуть» → «Подписка возвращена» на месте (`role="status"`, фокус на этот текст). Ошибка «Вернуть» — «Не получилось. Попробуйте ещё раз.» под кнопкой. Невалидный токен — «Ссылка недействительна. Управлять письмами можно в настройках приложения.» Никаких данных аккаунта и ссылок внутрь |
| **404** — корневой `apps/web/src/app/not-found.tsx` | Общая стилизованная 404 каркаса `PublicNotFound`: `h1` «Страница не найдена» (`display-sm`), текст «Такой страницы нет. Проверьте ссылку.» (`body`), Secondary «На главную» → `/`; тот же футер и звёздный фон, что у `/l` и `/i`; без формы входа и без меню админки | Отвечает на `notFound()` гейта `/admin` (аноним и USER) и на прочие несуществующие адреса Next.js: HTTP 404, `noindex` в мета-тегах, без намёка, что раздел существует (D-82, `docs/ui-rules.md` п. 18) |
| **`/admin`** | Главная админки — сетка плиток разделов: плитка — ссылка (`<a href>`) на `$surface` с рамкой `$border`, радиусом `$lg`, иконкой 24 px на подложке `$muted`, заголовком `heading` и одной строкой пояснения `body` `muted`; сетка — CSS grid `auto-fill minmax(240px, 1fr)` без пиксельной ширины из JS (правило 15); «Подборки» → `/admin/collections`, «Теги» → `/admin/tags`; новые разделы добавляются плиткой из конфига `ADMIN_SECTIONS` (`admin-home.tsx`), сетка не меняется. Внутри раздела: боковое меню ведёт на `/admin/collections` и `/admin/tags` (на главной активного пункта нет), таблицы — обычные `<table>` (библиотеки таблиц нет) с `<caption>` и `<th scope="col">`, формы — общий `Dialog` в раскладке `detail` с заголовком (боковой панели-шторки в пакете нет, второй слой повторял бы контракт), публикация — Switch, toast `role="status"`; над формой — `ChoiceList` «Язык текста» из `SUPPORTED_LOCALES` (сейчас `ru`): одна строка на язык с кодом и подсказкой-заполненностью «Переведено / Нет перевода / Устарело», поля подписаны языком («Название (ru)»), сохранение отправляет все языки сразу, а неизменённый язык сохраняет свою отметку; в таблице подборок — колонка «Переводы» с бейджами «RU · Переведено», у элемента над его полями — та же строка заполненности. Бренд-цвета из токенов; рассчитана на компьютер, от 1024 px, уже — одной колонкой с горизонтальной прокруткой таблиц | Создать, изменить, перевести, опубликовать, снять с публикации; «Удалить» тег — подтверждение «Отменить нельзя» (`Dialog` `alertdialog`). USER и аноним видят нашу стилизованную 404 (`PublicNotFound`) с HTTP 404 и `noindex`, без формы входа — чтобы не выдавать, что страница есть (D-82, D-83). Пустые таблицы — «Подборок пока нет» / «Тегов на модерации нет». **`/admin/tags` (CLE-157, П9.6):** две таблицы — «Свои теги на модерации» («Текст», «Использований», «Действия») и «Каталог тегов» («Тег», «Slug», «Действия»); у строки каждой — ghost-кнопка «Удалить», открывающая `Dialog` `alertdialog` «Удалить тег?» с последствиями («…и этот текст больше нельзя будет ввести» / «…и исчезнет из каталога») и фразой «Отменить это действие будет нельзя», подтверждение — `destructive` с ожиданием ответа. После успеха строка исчезает, тост «Тег удалён»; каталог без тегов — строка «В каталоге пока нет тегов» |

## Do's and Don'ts

> Полный свод правил интерфейса с «почему» и способом проверки — [`docs/ui-rules.md`](../../../../docs/ui-rules.md); ревью UI-PR — по чек-листу оттуда.

| Do | Don't |
|----|-------|
| Один primary action на экран | Стек CTA «оплатить / скинуться / куплю» в R1 |
| Accent — спокойная secondary и «ваша бронь» | Accent на навигации, логотипе, пустых состояниях |
| Lora — заголовки, точечно в теле экрана | Body в serif «для уюта» |
| На широком экране — меню, сетка, правая колонка, диалог по центру | Растянутый на 1440 px телефон с нижними вкладками |
| Зона касания 44×44 везде, фокус виден везде | Действия, доступные только по hover; `hitSlop` вместо настоящей зоны |
| Выбранный раздел — заливка и вес | Нижняя полоса или подчёркивание у выбранного раздела |
| Обязательное поле — контрастная `*` в подписи + `aria-required`; кольцо фокуса не обрезается контейнером с `overflow` | Обязательные поля без пометки; `overflow: hidden`, срезающий кольцо фокуса |
| У карточки и строки одно главное действие, остальное — в `⋮`; люди в списках — ссылки | Ряд кнопок под строкой; иконка «люди» вместо человека в уведомлении |
| Необратимые действия — только с подтверждением «Отменить нельзя» | Переключатель, который можно снять, и молчаливое необратимое действие |
| Фото ужато на устройстве, в базе только ключ | Хранить фото в базе или грузить исходник 5 МБ |
| Скрытые желания просто отсутствуют | «Ещё 3 желания скрыты», gate-панель, 404 вместо пустого |
| Копирование ссылки + toast «Ссылка скопирована» | Кнопка «Поделиться желанием», share-sheet, QR |
| Приглушать `закрыт` | Показывать `закрыт` как ошибку |
| Светлая и тёмная темы на одних токенах | Жёлтый/золотой акцент, градиентный CTA, glow, стекло |
| Подсказка установить приложение — одна, закрывается | Баннер на каждом экране, модалка «Скачайте приложение» |
| Системные шторки, выбор даты, жесты «назад»; исключение — выбор дня рождения **без года** (`BirthdayPicker`, D-73) | Самодельный выбор даты на телефоне |
