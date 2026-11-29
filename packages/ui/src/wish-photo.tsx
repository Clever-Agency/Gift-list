import { YStack } from "@tamagui/stacks";
import { Photo } from "./photo";
import { PhotoOverlay } from "./photo-overlay";
import { PhotoPlaceholder } from "./photo-placeholder";

export type WishPhotoProps = {
  /**
   * The wish title: the placeholder tint is derived from it, so the same wish always
   * looks the same. The photo itself is decorative — the title next to it carries the
   * meaning — so it never becomes a name of the image.
   */
  title: string;
  /** A real photo, when the wish has one; until ARCH-A18 the placeholder fills the plate. */
  url?: string | null;
  /**
   * Viewers only: the wish is reserved — the 40 % scrim and the lock over the photo
   * (`DESIGN.md` → PhotoOverlay, D-77). The owner never gets it (D-49).
   */
  reserved?: boolean;
  /** The translated word for the screen reader, e.g. «Забронировано». */
  reservedLabel?: string;
  testID?: string;
};

/**
 * The photo of the wish page (`DESIGN.md` → «Фото на странице желания», D-76): the
 * same plate as the card of `WishCard`, but wider — 4:5 on a phone and 16:9 from the
 * `medium` breakpoint — so the page opens with the picture instead of a title.
 *
 * There is no photo in the wish contract yet (`giftCardSchema` has no `photoUrl`), so
 * the stand-in of v8 fills the plate: a calm tinted panel with the moon of the product
 * and no text. A reserved wish wears the same lock as on the card, one mark of
 * `PHOTO_MARK_SIZE`, so «нет фото» and «забронировано» weigh the same. The plate is
 * the positioning box of the overlay and carries the card radius and shadow, so the
 * scrim stops exactly at the picture.
 */
export function WishPhoto({
  title,
  url,
  reserved = false,
  reservedLabel,
  testID,
}: WishPhotoProps) {
  return (
    <YStack
      testID={testID}
      position="relative"
      width="100%"
      aspectRatio={{ default: 4 / 5, medium: 16 / 9 }}
      overflow="hidden"
      borderRadius="$lg"
      backgroundColor="$muted"
      boxShadow="$shadow-card"
    >
      <Photo url={url} placeholder={<PhotoPlaceholder seed={title} />} />
      {reserved ? (
        <PhotoOverlay
          label={reservedLabel}
          testID={testID ? `${testID}-reserved` : undefined}
        />
      ) : null}
    </YStack>
  );
}

WishPhoto.displayName = "WishPhoto";
