import { OwnerWishlist } from "@/wishlist/owner-wishlist";

/**
 * «Мой вишлист» (Story 2.1) — the owner's list with the full page of its own:
 * brand line, title, bell, copy buttons and footer.
 *
 * П4.1 (D-71): the list itself lives in `OwnerWishlist`, because the shared
 * wishlist screen `/u/<nick>` shows the same owner mode inside its profile
 * header. This route keeps the whole-screen look until П4.3 turns `/` into the
 * home page; then the embedded mode is the only caller left.
 */
export default function MyWishlistScreen() {
  return <OwnerWishlist mode="screen" />;
}

MyWishlistScreen.displayName = "MyWishlistScreen";
