import type { CommunitySession } from "./community-session.web";

/** У браузера нет системного разрешения на чтение адресной книги. */
export function useContactPermission(_session: CommunitySession | null): void {}
