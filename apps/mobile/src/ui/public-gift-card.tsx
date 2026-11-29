import { formatPrice, type GiftCard as GiftCardData } from "@gift-list/contracts";
import {
  Button,
  HeartButton,
  joinCardName,
  TagChipList,
  Text,
  WishCard as UiWishCard,
  XStack,
  YStack,
} from "@gift-list/ui";
import { Link, router } from "expo-router";
import { Platform } from "react-native";
import { useLocale, useTranslations } from "use-intl";
import { pressLink } from "@/navigation/link-press";
import { NavLink } from "@/ui/nav-link";
import { StatusPill } from "@/ui/status-pill";

/**
 * Story 3.3 / DESIGN → `/l/{token}`: the link visitor sees the same
 * `packages/ui` card as the owner, but without the visibility chip and without
 * the hidden-count affordance. The main zone is a real link to the wish page
 * `/gifts/{id}` (CLE-129, T4.4) and does not put `visibility` in the accessible
 * name. «Куплю сам» is a sibling and does not open the page.
 *
 * The server has already applied `VisibilityPolicy`: whatever arrives in
 * `gift` is allowed for this viewer. This component deliberately does not
 * inspect `gift.visibility`.
 */
export function PublicGiftCard({
  gift,
  width,
  listToken,
  ownerNick,
  heart = false,
}: {
  gift: GiftCardData;
  /** Pixels on the phone, the grid cell on the web (`useCardGrid`). */
  width: number | string;
  /** When set, the page and «Куплю сам» return here with `?reserve=` after auth. */
  listToken?: string;
  /**
   * The nick of the list owner. The wish page uses it for «Назад к списку желаний»
   * (D-78): a guest opened the wish from somebody's profile and goes back there, not
   * to their own wishlist. A public link list sends `listToken` instead — the page
   * then returns to `/wishlist/{token}`.
   */
  ownerNick?: string;
  /**
   * D-75: a heart over the photo opens the new-wish form prefilled from this wish.
   * The caller hides it on the owner's own list; a public link list keeps the
   * viewer's `listToken`, so the prefill read goes through the same link access.
   */
  heart?: boolean;
}) {
  const t = useTranslations("app.myWishlist");
  const tGift = useTranslations("app.gift");
  const tCollections = useTranslations("app.collections");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  const price =
    gift.priceAmount !== null && gift.priceCurrency !== null
      ? formatPrice(gift.priceAmount, gift.priceCurrency, locale)
      : null;
  // Story 5.7 / «Подписи брони»: the guest sees the stage «Подарено» (and
  // «Куплено» since Story 5.5) by `reservationLabel`; the holder's name stays a
  // separate line and follows the «Показывать другим гостям, что дарю я» toggle.
  const stage = gift.reservationLabel
    ? tGift(`detail.reservationLabel.${gift.reservationLabel}` as "detail.reservationLabel.BOUGHT")
    : null;
  const reservation =
    stage !== null || gift.reservedBy !== null ? (
      <YStack gap="$1">
        {stage !== null ? (
          <Text kind="label" tone="reserved" testID="gift-reservation-stage">
            {stage}
          </Text>
        ) : null}
        {gift.reservedBy ? (
          // CLE-129, T4.2 / D-55: the holder's name is a link to `/u/{nick}`. It sits
          // next to the card button, not inside it, so the link stays reachable by Tab.
          <XStack gap="$1" alignItems="center" flexWrap="wrap" testID="gift-reserved-by">
            <Text kind="label" tone="reserved">
              {t("reservedByPrefix")}
            </Text>
            <NavLink href={`/u/${encodeURIComponent(gift.reservedBy.nick)}`}>
              {gift.reservedBy.displayName}
            </NavLink>
          </XStack>
        ) : null}
      </YStack>
    ) : null;
  const tagLabels = gift.tags.map(function labelOfTag(tag) {
    return tag.label;
  });
  // D-77: an open wish is never labelled; a reserved one is marked by the lock over
  // the photo, and the screen reader hears the same word the mark stands for.
  const reserved = gift.status === "RESERVED";
  const statusLabel = reserved
    ? tGift("reservedOverlay")
    : gift.status === "CLOSED"
      ? tGift("status.CLOSED")
      : null;
  // `DESIGN.md` → Доступность: the pressable zone reads as one phrase — title,
  // price, status and all tags. The guest sees exactly this status on the card, and
  // the reservation line stays out of the name (CLE-135): the phrase adds nothing
  // that the eyes do not already show.
  const pressLabel = joinCardName([
    gift.title,
    price,
    statusLabel,
    tagLabels.length > 0 ? tagLabels.join(", ") : null,
  ]);

  function moreTagLabel(hiddenCount: number): string {
    return tGift("tagsMore", { count: hiddenCount });
  }

  function moreTagAccessibilityLabel(
    hiddenCount: number,
    hiddenLabels: readonly string[],
  ): string {
    return tGift("tagsMoreLabel", { count: hiddenCount, tags: hiddenLabels.join(", ") });
  }

  // D-75: the heart copies what the viewer already sees; the source read uses the
  // same access the card itself has, so a public link list hands its token along.
  const heartHref = heart
    ? `/gifts/new?from=gift:${encodeURIComponent(gift.id)}` +
      (listToken ? `&listToken=${encodeURIComponent(listToken)}` : "")
    : undefined;

  const showReserve =
    gift.quantity === "SINGLE" && gift.status === "OPEN";

  function detailParams(openReserve: boolean) {
    return {
      id: gift.id,
      ...(listToken ? { listToken } : {}),
      ...(ownerNick ? { ownerNick } : {}),
      title: gift.title,
      ...(openReserve ? { openReserve: "1" } : {}),
    };
  }

  function openReserveFlow() {
    router.push({ pathname: "/gifts/[id]", params: detailParams(true) });
  }

  return (
    <YStack gap="$2" width={width}>
      {/*
        The heart is a sibling of the card link, positioned by this wrapper: no
        interactive element is nested in another, and Tab goes card → heart
        (the same layout as the idea grid, CLE-151).
      */}
      <YStack position="relative" width="100%">
        {/*
          The router's `Link` hands `href` and `onPress` to the card; on the web that
          is a real `<a href>`, so the wish opens in a new tab like any link
          (CLE-129, T4.4), while the router keeps in-app navigation for a plain click.
        */}
        <Link href={{ pathname: "/gifts/[id]", params: detailParams(false) }} asChild>
          <UiWishCard
            title={gift.title}
            description={gift.description}
            closed={gift.status === "CLOSED"}
            price={price}
            status={gift.status === "CLOSED" ? <StatusPill status="CLOSED" /> : undefined}
            reserved={reserved}
            reservedLabel={reserved ? tGift("reservedOverlay") : undefined}
            tags={
              tagLabels.length > 0 ? (
                <TagChipList
                  labels={tagLabels}
                  testID="gift-tags"
                  moreLabel={moreTagLabel}
                  moreAccessibilityLabel={moreTagAccessibilityLabel}
                />
              ) : undefined
            }
            reservation={reservation}
            width={width}
            pressLabel={pressLabel}
          />
        </Link>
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
              testID={`gift-heart-${gift.id}`}
            />
          </YStack>
        ) : null}
      </YStack>
      {showReserve ? (
        <Button
          label={tCommon("buyMyself")}
          ariaLabel={tCommon("buyMyselfLabel", { title: gift.title })}
          variant="reserve"
          onPress={openReserveFlow}
        />
      ) : gift.quantity === "UNLIMITED" ? (
        <Text kind="label" tone="muted">
          {tGift("reserveNoButton.UNLIMITED")}
        </Text>
      ) : gift.status === "RESERVED" || gift.status === "CLOSED" ? (
        <Text kind="label" tone="muted">
          {tGift(`reserveNoButton.${gift.status}`)}
        </Text>
      ) : null}
    </YStack>
  );
}

PublicGiftCard.displayName = "PublicGiftCard";
