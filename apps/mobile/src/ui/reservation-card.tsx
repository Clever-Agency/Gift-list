import {
  formatDate,
  formatPrice,
  type ReservationCard as ReservationCardData,
} from "@gift-list/contracts";
import {
  Button,
  HeartButton,
  joinCardName,
  MoreVertical,
  Pressable,
  spacing,
  TagChip,
  Text,
  useThemeColor,
  WishCard,
  XStack,
  YStack,
  type FocusTarget,
} from "@gift-list/ui";
import { router } from "expo-router";
import { Platform } from "react-native";
import { useLocale, useTranslations } from "use-intl";
import { pressLink } from "@/navigation/link-press";
import { NavLink } from "@/ui/nav-link";

export type ReservationCardProps = {
  card: ReservationCardData;
  /** A request of this card is in flight: every control of the card is blocked. */
  busy?: boolean;
  /** Opens the wish detail; the card only makes a link of it when `canOpenGift`. */
  onOpenGift?: () => void;
  /** Opens the ⋮ menu of the screen; without it the card has no menu button. */
  onMenu?: () => void;
  /**
   * «Снять бронь» — единственное видимое действие карточки (Story 5.2/5.9, D-84
   * п. 15). Все остальные действия брони живут в ⋮; подтверждение снятия и запрос
   * принадлежат экрану.
   */
  onRelease?: () => void;
  /** The ⋮, so the screen's menu can return focus to it. */
  menuRef?: (node: FocusTarget | null) => void;
  /** Whether this card's ⋮ menu is open: the trigger then reports `aria-expanded`. */
  menuExpanded?: boolean;
  /** «Снять бронь», so the screen's confirm can return focus to it. */
  releaseRef?: (node: FocusTarget | null) => void;
  /** The card width: the grid passes the column in pixels or the cell (`"100%"`). */
  width?: number | string;
  testID?: string;
};

/**
 * Карточка одной брони держателя (Story 5.5, Story 5.9, D-56, D-80, D-84,
 * `DESIGN.md` → ReservationCard, `EXPERIENCE.md` → «Подписи брони»): та же
 * v8-карточка желания (`WishCard`) — фото или заглушка 4:5, поверх фото вместо
 * тегов чип-дата «до DD.MM.YYYY», название и описание по две строки, цена,
 * подпись этапа («Срок истёк», «Подарено») и чип «Куплено». Под карточкой —
 * «для @{ник}» владельца и одно видимое действие «Снять бронь» рядом с ⋮.
 *
 * «Купил», «Подарил», «Продлить до…» и переключатель «Показывать другим гостям,
 * что дарю я» — второстепенные действия, поэтому они живут в меню ⋮
 * (`docs/ui-rules.md` → правило 3): у карточки одно видимое действие, остальные за
 * иконкой. Карточка их не рисует и не запоминает: меню открывает и наполняет
 * экран, он же держит запросы и подтверждения необратимых «Купил»/«Подарил».
 *
 * «Для @ника» — ссылка на `/u/{ник}` (CLE-129, T4.4, D-84 п. 15), поэтому строка
 * владельца живёт в `reservation`, соседом кнопки карточки: ссылка внутри ссылки
 * карточки была бы вложенным интерактивом и недоступной с Tab.
 *
 * Цена — текущая цена желания (D-64.7): у недоступного желания (`canOpenGift =
 * false`) её нет, как и описания и ссылки на деталь. Теги и остальные желания в
 * карточку не попадают: набор полей задан `reservationCardSchema` (A-14, AD-7).
 *
 * Основная зона — ссылка на деталь только при `canOpenGift`: после unfriend,
 * Block или сужения видимости сервер отвечает `false`, и тогда карточка не
 * нажимается и не подсвечивается на hover, а действия остаются на месте.
 * Сердечко — форма нового желания с источником `from=gift:{id}` (D-75).
 *
 * Компонент ничего не запрашивает: `busy` и сами действия принадлежат экрану,
 * поэтому одна карточка не может отправить два запроса.
 */
export function ReservationCard({
  card,
  busy,
  onOpenGift,
  onMenu,
  onRelease,
  menuRef,
  menuExpanded,
  releaseRef,
  width,
  testID,
}: ReservationCardProps) {
  const t = useTranslations("app.reservations");
  const tGift = useTranslations("app.gift");
  const tCollections = useTranslations("app.collections");
  const tPhase = useTranslations("app.gift.detail.phase");
  const locale = useLocale();
  const menuIconColor = useThemeColor("muted-foreground");
  // D-84 п. 15: the deadline is a date chip over the photo, with the full year
  // («до 01.01.2027»); the locale decides the order through the shared formatter.
  const dueLabel = t("due", { date: formatDate(card.dueAt, locale) });
  // D-77/п. 7: the normal stage is never labelled; only «Срок истёк» and
  // «Подарено» say something a holder cannot see from the date chip alone.
  const stage = card.phase === "ACTIVE" ? null : tPhase(card.phase);
  const open = card.canOpenGift ? onOpenGift : undefined;
  // D-64.7: current price, none while the wish is unreachable or has no price.
  const price =
    card.canOpenGift && card.priceAmount !== null && card.priceCurrency !== null
      ? formatPrice(card.priceAmount, card.priceCurrency, locale)
      : null;
  const owner = t("owner", { nick: card.ownerNick });
  const pressLabel = joinCardName([
    card.titleSnapshot,
    price,
    owner,
    dueLabel,
    stage,
    card.bought ? t("boughtChip") : null,
  ]);
  // D-75: a reservation card is always someone else's wish. The heart is offered
  // only while the wish is still reachable (`canOpenGift`): otherwise the source
  // read would be a closed 404 and the form would open empty for no reason.
  const heartHref = card.canOpenGift
    ? `/gifts/new?from=gift:${encodeURIComponent(card.giftId)}`
    : undefined;

  // CLE-129, T4.4 / D-84 п. 15: «для @ника» — ссылка на профиль владельца. Она
  // стоит в `reservation`, соседом кнопки карточки: внутри ссылки карточки была бы
  // ссылка в ссылке.
  const ownerLine = (
    <XStack
      gap="$1"
      alignItems="center"
      flexWrap="wrap"
      testID={testID ? `${testID}-owner` : undefined}
    >
      <Text kind="caption" tone="muted">
        {t("ownerPrefix")}
      </Text>
      <NavLink href={`/u/${encodeURIComponent(card.ownerNick)}`}>
        {`@${card.ownerNick}`}
      </NavLink>
    </XStack>
  );

  // The date chip stands in the tag row over the photo (D-84 п. 15): a reservation
  // has no tags of its own, so the deadline is the one chip the holder needs there.
  const dueChip = (
    <TagChip
      variant="card"
      label={dueLabel}
      testID={testID ? `${testID}-due` : undefined}
    />
  );

  // D-77: the normal stage carries no word; an expired stage and «Подарено» do,
  // and the bought mark stays a chip after «Купил» (`EXPERIENCE.md` → Подписи брони).
  const status =
    stage !== null || card.bought ? (
      <XStack gap="$1" alignItems="center" flexWrap="wrap">
        {stage !== null ? (
          <Text kind="caption" tone="muted">
            {stage}
          </Text>
        ) : null}
        {card.bought ? (
          <TagChip
            variant="card"
            label={t("boughtChip")}
            testID={testID ? `${testID}-bought-chip` : undefined}
          />
        ) : null}
      </XStack>
    ) : undefined;

  const menu = onMenu ? (
    <Pressable
      ref={menuRef}
      role="button"
      aria-label={tGift("closed.menuLabel", { title: card.titleSnapshot })}
      aria-haspopup="dialog"
      aria-expanded={menuExpanded}
      onPress={onMenu}
      disabled={busy}
      width="$touch-target"
      height="$touch-target"
      alignItems="center"
      justifyContent="center"
      borderRadius="$md"
      testID={testID ? `${testID}-menu` : undefined}
    >
      {/* D-84 / `DESIGN.md` → OverflowMenu: иконка `MoreVertical` 16 px, не текстовый «⋯». */}
      <MoreVertical size={spacing["icon-small"]} color={menuIconColor} />
    </Pressable>
  ) : undefined;

  // D-84 п. 15 / правило 3: «Снять бронь» — одно видимое действие карточки. Это не
  // удаление, поэтому кнопка обычная (`outline`), а не коралловая.
  const footer = onRelease ? (
    <Button
      ref={releaseRef as never}
      variant="outline"
      label={t("release")}
      onPress={onRelease}
      disabled={busy}
      testID={testID ? `${testID}-release` : undefined}
    />
  ) : undefined;

  return (
    // The cell itself is the list item: the heart is its sibling next to the card
    // link, never a control nested in another one (CLE-151, D-75).
    <YStack
      role="listitem"
      position="relative"
      width={width ?? "100%"}
      testID={testID ? `${testID}-cell` : undefined}
    >
      <WishCard
        testID={testID}
        width="100%"
        listItem={false}
        title={card.titleSnapshot}
        // ARCH-A18: wishes have no photos yet; the placeholder fills the plate until
        // `photoUrl` arrives, then the same AD-7-gated URL the detail shows.
        imageUrl={card.photoUrl}
        // A-14: the note is gated like the price — a stale payload must not turn a
        // closed card into a second read of the wish.
        description={card.canOpenGift ? card.description : null}
        price={price}
        status={status}
        tags={dueChip}
        reservation={ownerLine}
        onPress={open}
        pressLabel={open ? pressLabel : undefined}
        menu={menu}
        footer={footer}
      />
      {heartHref ? (
        <YStack position="absolute" top="$2" right="$2" zIndex="$base">
          <HeartButton
            label={tCollections("addToWishlist")}
            href={heartHref}
            onPress={
              Platform.OS === "web"
                ? pressLink(heartHref)
                : function openHeart() {
                    router.navigate(heartHref);
                  }
            }
            testID={testID ? `${testID}-heart` : undefined}
          />
        </YStack>
      ) : null}
    </YStack>
  );
}

ReservationCard.displayName = "ReservationCard";
