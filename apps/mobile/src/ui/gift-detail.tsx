import { formatPrice, type DetailViewer, type GiftCard } from "@gift-list/contracts";
import {
  Button,
  Heading,
  HeartButton,
  TagChipList,
  Text,
  WishPhoto,
  YStack,
} from "@gift-list/ui";
import { openURL } from "expo-linking";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import { useLocale, useTranslations } from "use-intl";
import { pressLink } from "@/navigation/link-press";
import { NavLink } from "@/ui/nav-link";
import { StatusPill } from "@/ui/status-pill";

/**
 * Кто видит желание — текст, а не чип: чип с карточки убран (D-54), а на своей
 * странице владелец должен видеть, кому желание открыто (EXPERIENCE → «Страница
 * желания», D-63).
 */
const VISIBILITY_KEY = {
  PUBLIC: "visibility.PUBLIC",
  FRIENDS: "visibility.FRIENDS",
  SECRET: "visibility.SECRET",
} as const;

export type GiftDetailProps = {
  gift: GiftCard;
  viewer: DetailViewer;
  /**
   * Блоки зрителя между полями и действиями: строка держателя и бронь. Владелец
   * ничего из этого не получает (AD-15, D-49), поэтому блоки приходят сюда только
   * от экрана гостя и здесь не строятся.
   */
  children?: ReactNode;
  /** Действия этого зрителя: «Куплю сам», «Снять бронь», «Изменить». */
  actions?: ReactNode;
  /**
   * «Назад» (D-78): адрес списка, из которого открыли желание — вишлист владельца
   * `/u/{ник}` (экран сам подставляет свой ник владельца, П4.1), публичный список
   * `/wishlist/{token}` или «Мои брони». По умолчанию — `/`: экран без известного
   * списка-источника (гость из уведомления) решает сам, а Ctrl/Cmd-клик получает
   * обычную ссылку на главную.
   */
  backHref?: string;
  /**
   * Подпись «Назад». По умолчанию — `app.gift.backToList` («Назад к списку
   * желаний»); из броней экран передаёт «К броням» (правило 13 `docs/ui-rules.md`).
   */
  backLabel?: string;
  /**
   * Нажатие ссылки «Назад» до перехода по `backHref` (CLE-150). Экран решает, куда
   * вернуться, когда список-источник неизвестен; событие приходит, чтобы Ctrl/Cmd и
   * средняя кнопка оставили `href` браузеру. Без обработчика ссылка просто ведёт по
   * `backHref`.
   */
  backOnPress?: (event?: unknown) => void;
  /**
   * D-75: a foreign wish carries a heart over the photo that opens the new-wish
   * form prefilled from this wish. The owner never gets it — the `viewer` gate is
   * the second AD-15 check of the page.
   */
  heartHref?: string;
};

/**
 * Тело страницы желания `/gifts/{id}` (D-63): сверху фото-заглушка — та же плитка,
 * что у карточки, но шире (4:5, от `medium` — 16:9), под ней все теги развёрнуто,
 * затем название, описание, цена, ссылка на магазин и особый статус (D-76). У
 * гостя забронированное желание помечено замком на фото (D-77), у владельца такого
 * признака нет вовсе: даже если сервер по ошибке пришлёт `RESERVED` с держателем,
 * желание читается как открытое (AD-15, D-49). Только владельцу показывается «Кто
 * видит».
 *
 * «Фото» в контракте желания пока нет (`giftCardSchema` без `photoUrl`), поэтому
 * плитку заполняет заглушка v8 — та же, что на карточке; настоящее фото подхватится
 * пропом `url` у `WishPhoto`, когда появится в контракте (ARCH-A18).
 */
export function GiftDetail({
  gift,
  viewer,
  children,
  actions,
  backHref = "/",
  backLabel,
  backOnPress,
  heartHref,
}: GiftDetailProps) {
  const tGift = useTranslations("app.gift");
  const tCollections = useTranslations("app.collections");
  const locale = useLocale();
  const link = gift.linkUrl;
  // D-49: the owner never sees a reservation, so a stale `RESERVED` reads as open.
  const status = viewer === "owner" && gift.status === "RESERVED" ? "OPEN" : gift.status;
  // D-77: the lock of `PhotoOverlay` speaks for a booked wish on the page, exactly as
  // on the card; the owner never gets it (the second AD-15 check of this page).
  const reserved = viewer === "guest" && status === "RESERVED";
  // D-75: the heart belongs to a foreign wish only; the owner gate holds even if a
  // caller hands a target by mistake (AD-15).
  const heart = viewer === "guest" ? heartHref : undefined;

  return (
    <YStack gap="$4" flexGrow={1} testID="gift-detail">
      <YStack position="relative" width="100%">
        <WishPhoto
          title={gift.title}
          reserved={reserved}
          reservedLabel={reserved ? tGift("reservedOverlay") : undefined}
          testID="gift-photo"
        />
        {heart ? (
          <YStack position="absolute" top="$2" right="$2" zIndex="$base">
            <HeartButton
              label={tCollections("addToWishlist")}
              href={heart}
              onPress={
                Platform.OS === "web"
                  ? pressLink(heart)
                  : function openHeart() {
                      router.navigate(heart);
                    }
              }
              testID="gift-heart"
            />
          </YStack>
        ) : null}
      </YStack>
      {gift.tags.length > 0 ? (
        <TagChipList
          labels={gift.tags.map(function tagLabel(tag) {
            return tag.label;
          })}
          // The wish page shows every tag under the photo (`DESIGN.md` → WishCard);
          // only the card collapses the row into «+N» (CLE-150).
          slots="all"
          moreLabel={function moreTags(count: number) {
            return tGift("tagsMore", { count });
          }}
        />
      ) : null}
      <Heading level={1} kind="display-sm">
        {gift.title}
      </Heading>
      {gift.description ? <Text kind="body">{gift.description}</Text> : null}
      {gift.priceAmount !== null && gift.priceCurrency !== null ? (
        <Text kind="label" tone="muted">
          {formatPrice(gift.priceAmount, gift.priceCurrency, locale)}
        </Text>
      ) : null}
      {link ? (
        <YStack gap="$1">
          <Text kind="label" tone="muted">
            {tGift("detail.link")}
          </Text>
          {/* The web keeps a real `<a href>`; a phone hands the URL to the system browser. */}
          <Button
            label={link}
            href={link}
            variant="ghost"
            ariaLabel={`${tGift("detail.link")}: ${link}`}
            onPress={
              Platform.OS === "web"
                ? undefined
                : function openShopLink() {
                    void openURL(link);
                  }
            }
          />
        </YStack>
      ) : null}
      {/* D-77: an open wish is never labelled; a booked one is marked by the lock on
          the photo, so only the closed wish spells its status out here. */}
      {status === "CLOSED" ? <StatusPill status="CLOSED" /> : null}
      {viewer === "owner" ? (
        <YStack gap="$1" testID="gift-visibility">
          <Text kind="label" tone="muted">
            {tGift("detail.visibility")}
          </Text>
          <Text kind="body">{tGift(VISIBILITY_KEY[gift.visibility])}</Text>
        </YStack>
      ) : null}
      {children}
      <YStack flexGrow={1} />
      {actions}
      {/* D-78 / правило 13: «Назад» называет и открывает экран-источник, а не «мой». */}
      <NavLink href={backHref} onPress={backOnPress}>
        {backLabel ?? tGift("backToList")}
      </NavLink>
    </YStack>
  );
}

GiftDetail.displayName = "GiftDetail";
