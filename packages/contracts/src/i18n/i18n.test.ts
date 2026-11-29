import { describe, expect, it } from "vitest";
import { PRODUCT_NAME } from "../brand";
import { ERROR_CODES, ERROR_REASONS, PASSWORD_MAX, PASSWORD_MIN } from "../index";
import {
  compareForSort,
  formatDate,
  formatDay,
  formatPrice,
  getMessages,
  negotiateLocale,
  normalizeForSearch,
  preferredFromAcceptLanguage,
} from "./index";
import { getWebMessages } from "./web-messages";

describe("negotiateLocale", () => {
  it("returns ru for an empty list", () => {
    expect(negotiateLocale([])).toBe("ru");
  });

  it("returns ru when nothing is supported", () => {
    expect(negotiateLocale(["en-US"])).toBe("ru");
  });

  it("matches the language subtag of a regional tag", () => {
    expect(negotiateLocale(["ru-BY"])).toBe("ru");
  });

  it("negotiates ru out of an Accept-Language header that also lists English", () => {
    expect(negotiateLocale(preferredFromAcceptLanguage("en-US,ru;q=0.8"))).toBe("ru");
  });

  it("falls back when the header is only English", () => {
    expect(negotiateLocale(preferredFromAcceptLanguage("en;q=0.9"))).toBe("ru");
  });

  it("treats a missing header as no preference", () => {
    expect(preferredFromAcceptLanguage(null)).toEqual([]);
    expect(negotiateLocale(preferredFromAcceptLanguage(null))).toBe("ru");
  });
});

describe("normalizeForSearch", () => {
  it("folds ё and an NFD spelling of the same name", () => {
    expect(normalizeForSearch("Алёна")).toBe("алена");
    expect(normalizeForSearch("Алёна".normalize("NFD"))).toBe("алена");
  });

  it("keeps й", () => {
    expect(normalizeForSearch("Йога")).toBe("йога");
  });
});

describe("formatDate", () => {
  it("formats a calendar date without shifting the day", () => {
    expect(formatDate("2026-10-31", "ru")).toBe("31.10.2026");
  });

  it("formats an instant in the requested time zone", () => {
    expect(formatDate("2026-10-31T23:30:00.000Z", "ru", { timeZone: "Europe/Minsk" })).toBe(
      "01.11.2026",
    );
  });

  /** Story 5.5: the reservation card shows «до DD.MM»; the detail keeps the full date. */
  it("drops the year only when the caller asks for the short form", () => {
    expect(formatDate("2026-11-20", "ru", { year: false })).toBe("20.11");
    expect(formatDate("2026-11-20", "ru")).toBe("20.11.2026");
    expect(formatDate("2026-11-20", "ru", { year: true })).toBe("20.11.2026");
  });
});

/**
 * CLE-124/S9c: one day in words for the user's language. `Intl` decides the
 * order, so `ru` reads «3 декабря» and `en` reads «December 3» with no month
 * table in the code.
 */
describe("formatDay", () => {
  it("writes the day and the month in words for the locale", () => {
    expect(formatDay("2026-12-03", "ru")).toBe("3 декабря");
    expect(formatDay("2026-12-03", "en")).toBe("December 3");
  });

  it("keeps a calendar day from shifting in any zone", () => {
    expect(formatDay("2026-12-03", "ru", "Pacific/Kiritimati")).toBe("3 декабря");
  });

  it("formats an instant in the recipient's zone across midnight", () => {
    expect(formatDay("2026-11-25T21:00:00.000Z", "ru", "Europe/Minsk")).toBe("26 ноября");
    expect(formatDay("2026-11-25T21:00:00.000Z", "ru", "UTC")).toBe("25 ноября");
  });
});

describe("formatPrice", () => {
  it("formats BYN from minor units with the currency code", () => {
    expect(formatPrice(1050, "BYN", "ru")).toBe("10,50\u00a0BYN");
  });

  it("formats RUB with the ruble sign", () => {
    expect(formatPrice(250000, "RUB", "ru")).toBe("2\u00a0500,00\u00a0₽");
  });

  it("throws for a currency outside the closed set", () => {
    expect(() => formatPrice(100, "GBP", "ru")).toThrow();
  });
});

describe("compareForSort", () => {
  it("orders Алена, Алёна, then Яна", () => {
    const names = ["Яна", "Алёна", "Алена"];
    names.sort((left, right) => compareForSort("ru", left, right));
    expect(names).toEqual(["Алена", "Алёна", "Яна"]);
  });
});

describe("catalogs", () => {
  it("does not embed the product name, neither the current nor the old one", () => {
    const catalog = JSON.stringify(getMessages("ru"));
    expect(catalog.includes(PRODUCT_NAME)).toBe(false);
    expect(catalog.includes("Gift List")).toBe(false);
  });
});

describe("not-found copy", () => {
  /**
   * CLE-102: a not-found state is one and the same sentence on the web page and
   * in the app, and a sentence ends with a period (`EXPERIENCE.md` → State
   * Patterns: «Список не найден.», «Приглашение не найдено.»).
   */
  it("is the same sentence with a final period on the web and in the app", () => {
    const { web, app } = getWebMessages("ru");
    const pairs: ReadonlyArray<readonly [string, string]> = [
      [web.wishlist.notFound, app.myWishlist.listNotFound],
      [web.wishlist.wishNotFound, app.gift.giftNotFound],
      [web.invite.notFound, app.invite.notFound],
    ];

    for (const [webText, appText] of pairs) {
      expect(webText).toBe(appText);
      expect(webText.endsWith(".")).toBe(true);
    }
  });

  /** A page title is not a sentence: it drops the final period before the brand. */
  it("keeps the document titles without the final period", () => {
    const { web } = getWebMessages("ru");

    expect(web.wishlist.notFoundTitle).toBe(`${web.wishlist.notFound.slice(0, -1)} — {brand}`);
    expect(web.wishlist.wishNotFoundTitle).toBe(
      `${web.wishlist.wishNotFound.slice(0, -1)} — {brand}`,
    );
    expect(web.invite.notFoundTitle).toBe(`${web.invite.notFound.slice(0, -1)} — {brand}`);
  });
});

describe("public shell copy", () => {
  /**
   * CLE-105: the skip link is the first stop of the Tab order on `/l` and `/i`
   * (`DESIGN.md` → Порядок Tab, Next-страницы). One sentence in the catalog, so
   * the shell never hard-codes the label.
   */
  it("names the skip link «Перейти к содержимому» without a final period", () => {
    const { skipToContent } = getWebMessages("ru").web;

    expect(skipToContent).toBe("Перейти к содержимому");
    expect(skipToContent.endsWith(".")).toBe(false);
  });
});

/**
 * CLE-141/S0-1: the SPA reads `getMessages`, which must not drag the Next-only
 * catalogs out of the web bundle. `getWebMessages` adds `web` and `email`.
 */
describe("client and Next catalogs", () => {
  it("keeps the Next-only web and email catalogs out of the app messages", () => {
    const client = getMessages("ru");
    const next = getWebMessages("ru");

    expect(client as unknown as Record<string, unknown>).not.toHaveProperty("email");
    expect(client as unknown as Record<string, unknown>).not.toHaveProperty("web");
    expect(next.email.writeToSupport).toBe("Написать в техподдержку");
    expect(next.web.skipToContent).toBe("Перейти к содержимому");
    expect(client.common.skipToContent).toBe("Перейти к содержимому");
    expect(client.common.buyMyself).toBe("Куплю сам");
    // The fixed sentence of an irreversible action (D-80, `ConfirmDialog` variant
    // «irreversible»); the screen never types it by hand.
    expect(client.common.irreversible).toBe("Отменить это действие будет нельзя.");
  });

  it("falls back to ru for an unknown locale", () => {
    expect(getWebMessages("en").email.writeToSupport).toBe("Написать в техподдержку");
  });
});

/**
 * D-53 (CLE-129): the contact link goes to support, not to the author. One label
 * for the app footer, `/profile`, the Next pages and the catalog of the letters.
 */
describe("support link copy", () => {
  it("is «Написать в техподдержку» in the common and email catalogs", () => {
    const messages = getWebMessages("ru");

    expect(messages.common.writeToSupport).toBe("Написать в техподдержку");
    expect(messages.email.writeToSupport).toBe(messages.common.writeToSupport);
  });
});

/**
 * Story 6.2, ред. Story 6.9 / D-69: названия пяти разделов навигации и подпись
 * badge входящих запросов. «Главная», «Мой вишлист», «Сообщество», «Брони»,
 * «Настройки» — дословно из `EXPERIENCE.md` и `DESIGN.md`; «Мой профиль» и формы
 * множественного числа badge — новые, без утверждения в UX (Open Questions 6.2,
 * п. 13). Шаблон badge повторяет «Сообщество, N запроса».
 */
/**
 * CLE-153/П5.1, D-68, D-81: подписи страниц «Сообщества» — дословно из
 * `EXPERIENCE.md` → «Сообщество» и `DESIGN.md` → NavTabs. Счётчик `(N)` в
 * каталог не входит: его дорисовывает `NavTabs` справа от подписи.
 */
describe("community section copy", () => {
  it("names the five pages and the row label verbatim", () => {
    expect(getMessages("ru").app.community).toEqual({
      navLabel: "Разделы сообщества",
      pageTitle: "{title} — {brand}",
      friends: "Друзья",
      following: "Я подписан",
      followers: "Мои подписчики",
      requests: "Запросы",
      search: "Поиск",
    });
  });

  it("builds a page title from the page name and the brand", () => {
    const community = getMessages("ru").app.community;

    expect(community.pageTitle.replace("{title}", community.following).replace("{brand}", PRODUCT_NAME)).toBe(
      `Я подписан — ${PRODUCT_NAME}`,
    );
  });

  /**
   * CLE-153/П5.6: под результатом поиска кнопок нет, приглашение живёт в `⋮` и
   * называется «Позвать в друзья» дословно (`EXPERIENCE.md` → «Сообщество ·
   * Поиск»); само действие то же, что «Добавить в друзья» на профиле.
   */
  it("names the search invite item verbatim", () => {
    expect(getMessages("ru").app.search.menu.invite).toBe("Позвать в друзья");
  });
});

describe("navigation copy", () => {
  /** The ICU plural of the catalog, resolved the way next-intl does for Russian. */
  function communityBadge(count: number): string {
    const template = getMessages("ru").app.nav.communityBadge;
    const start = template.indexOf("{count, plural,");
    if (start < 0) throw new Error("app.nav.communityBadge без ICU-плюрала");
    // Everything after the plural header up to its closing brace: the four forms.
    const body = template.slice(start + "{count, plural,".length, -1);
    const forms = new Map<string, string>();
    for (const [, category, text] of body.matchAll(/(\w+)\s*\{([^{}]*)\}/g)) {
      forms.set(category, text);
    }
    const category = new Intl.PluralRules("ru").select(count);
    const chosen = forms.get(category) ?? forms.get("other") ?? "";
    return `${template.slice(0, start)}${chosen.replace("#", String(count))}`;
  }

  it("keeps the section names verbatim and not empty", () => {
    const nav = getMessages("ru").app.nav;

    expect(nav.sections).toBe("Разделы");
    expect(nav.home).toBe("Главная");
    expect(nav.wishlist).toBe("Мой вишлист");
    expect(nav.community).toBe("Сообщество");
    expect(nav.reservations).toBe("Брони");
    expect(nav.settings).toBe("Настройки");

    for (const text of Object.values(nav)) {
      expect(text.trim().length).toBeGreaterThan(0);
    }
  });

  it("carries only the navigation keys of Story 6.2 / 6.9", () => {
    expect(Object.keys(getMessages("ru").app.nav).sort()).toEqual([
      "community",
      "communityBadge",
      "home",
      "reservations",
      "sections",
      "settings",
      "wishlist",
    ]);
  });

  it("formats the incoming-request badge for 1, 2 and 5", () => {
    const template = getMessages("ru").app.nav.communityBadge;

    expect(template).toContain("{count, plural");
    expect(communityBadge(1)).toBe("Сообщество, 1 запрос");
    expect(communityBadge(2)).toBe("Сообщество, 2 запроса");
    expect(communityBadge(5)).toBe("Сообщество, 5 запросов");
  });
});

/**
 * CLE-152/П4.5, D-72, `EXPERIENCE.md` → Настройки: хаб — пять строк-пунктов.
 * Подписи дословно из спеки (это те же слова, что в навигации и в меню профиля),
 * а тема письма в поддержку называет продукт и версию сборки.
 */
describe("settings hub copy", () => {
  it("names the five rows of D-72 verbatim", () => {
    expect(getMessages("ru").app.settings.menu).toEqual({
      personal: "Личные данные",
      dates: "Мои даты",
      app: "Параметры приложения",
      support: "Написать в техподдержку",
      signOut: "Выйти",
    });
  });

  it("carries the app version in the support subject", () => {
    const settings = getMessages("ru").app.settings;

    expect(settings.supportSubject).toContain("{brand}");
    expect(settings.supportSubject).toContain("{version}");
    expect(settings.supportSubjectNoVersion).toContain("{brand}");
  });
});

/**
 * CLE-150/P2.7 и `docs/ui-rules.md` → правило 9: уровни видимости желания — короткие
 * существительные в именительном падеже, одни и те же слова в форме и на странице
 * желания, как у «Моих дат» («Все / Друзья / Только я»).
 */
describe("wish visibility copy", () => {
  it("names the three levels «Все», «Друзья», «Секрет»", () => {
    expect(getMessages("ru").app.gift.visibility).toEqual({
      PUBLIC: "Все",
      FRIENDS: "Друзья",
      SECRET: "Секрет",
    });
  });
});

describe("invite confirmation copy", () => {
  /**
   * CLE-73 followup: the name is not declined (AD-24), so the sentence names
   * «пользователя» and keeps the display name in «ёлочки», the same way the
   * catalog quotes `{char}` and `{query}`.
   */
  it("quotes the display name and substitutes it unchanged", () => {
    const text = getMessages("ru").app.invite.addTitle;

    expect(text).toBe("Добавить пользователя «{name}» в друзья?");
    expect(text.match(/\{name\}/g)).toHaveLength(1);
    expect(text.replace("{name}", "Сергей")).toBe("Добавить пользователя «Сергей» в друзья?");
  });
});

describe("reservation release copy", () => {
  /**
   * Story 5.2: the holder's confirm is worded by the AC of the story and by
   * `EXPERIENCE.md`. D-49 (CLE-124) removed the owner's release, so the warning
   * sentences are gone with it.
   */
  it("keeps the release texts verbatim and not empty", () => {
    const release = getMessages("ru").app.gift.release;

    expect(release.title).toBe("Снять бронь? Желание снова станет открытым.");
    expect(release.confirm).toBe("Снять бронь");
    expect(release.cancel).toBe("Отмена");
    for (const text of Object.values(release)) {
      expect(text.length).toBeGreaterThan(0);
    }
  });
});

/**
 * CLE-124/S9b-1: the confirm window no longer promises that «Купил» protects the
 * reservation — the timer releases any live reservation after 168 hours, so the
 * hint and its key are gone instead of reworded.
 */
describe("reserve confirm copy", () => {
  it("keeps only the date, the guests' switch and the buttons", () => {
    const { reserveConfirm } = getMessages("ru").app.gift;

    expect(Object.keys(reserveConfirm).sort()).toEqual([
      "cancel",
      "confirm",
      "dueCaption",
      "dueHint",
      "dueLabel",
      "showOthers",
      "title",
    ]);
    expect("boughtHint" in reserveConfirm).toBe(false);
  });
});

describe("closing copy", () => {
  /**
   * Story 5.3: закрытие владельцем, секция «Получено» и undo-тост — дословно из
   * epics (Story 5.3), EXPERIENCE (Undo toast, Received section) и DESIGN
   * (Archive section, мелкие элементы: «Вернуть в открытые · ещё N мин»).
   */
  it("keeps the close, closed and undo texts verbatim", () => {
    const { app, common } = getMessages("ru");
    const { close, closed, toast } = app.gift;

    expect(close.menuAction).toBe("Отметить полученным");
    expect(close.title).toBe("Подарок «{title}» получен?");
    expect(close.confirm).toBe("Подтвердить");
    expect(close.cancel).toBe("Отмена");

    expect(closed.undo).toBe("Вернуть в открытые");
    expect(closed.undoWithTime).toBe("Вернуть в открытые · ещё {minutes} мин");
    expect(closed.copy).toBe("Хочу ещё такой");
    expect(closed.delete).toBe("Удалить");
    expect(closed.sectionOwner).toBe("Получено ({count})");
    expect(closed.sectionViewer).toBe("Уже подарено");
    // Story 6.4: the ⋯ of a card is named after its wish, not just «Меню».
    expect(closed.menuLabel).toBe("Меню: {title}");

    expect(toast.closed).toBe("Отмечено полученным");
    expect(toast.undo).toBe("Отменить");

    expect(common.errors.reason.UNDO_WINDOW_EXPIRED).toBe("Время на отмену вышло");

    for (const text of [...Object.values(close), ...Object.values(closed)]) {
      expect(text.length).toBeGreaterThan(0);
    }
  });

  it("substitutes the title and the minutes exactly once", () => {
    const { app } = getMessages("ru");

    expect(app.gift.close.title.replace("{title}", "Наушники")).toBe(
      "Подарок «Наушники» получен?",
    );
    expect(app.gift.closed.undoWithTime.replace("{minutes}", "7")).toBe(
      "Вернуть в открытые · ещё 7 мин",
    );
    expect(app.gift.closed.menuLabel.replace("{title}", "Наушники")).toBe(
      "Меню: Наушники",
    );
  });

  it("counts the received section the same way as the archive", () => {
    const { app } = getMessages("ru");

    expect(app.gift.closed.sectionOwner).toContain("{count}");
    expect(app.myWishlist.archiveSection).toContain("{count}");
  });
});

/**
 * Story 5.5: «Мои брони» — экран держателя. Тексты из epics (Story 5.5),
 * EXPERIENCE (Empty states, Reservation actions, Подписи брони) и DESIGN
 * (ReservationCard), дословно. Три строки новых, без утверждения в UX:
 * `pageTitle`, `loading`, `openGift` (Open Questions спеки 5.5, п. 5).
 */
describe("reservation copy", () => {
  it("keeps the card, empty and action texts verbatim and not empty", () => {
    const reservations = getMessages("ru").app.reservations;

    expect(reservations.title).toBe("Мои брони");
    expect(reservations.pageTitle).toBe("Мои брони — {brand}");
    expect(reservations.loading).toBe("Загружаем брони");
    expect(reservations.emptyTitle).toBe("Броней нет");
    expect(reservations.emptyText).toBe(
      "Нажмите «Куплю сам» у желания друга — бронь появится здесь.",
    );
    expect(reservations.openGift).toBe("Открыть желание «{title}»");
    expect(reservations.owner).toBe("для @{nick}");
    expect(reservations.due).toBe("до {date}");
    expect(reservations.bought).toBe("Купил");
    expect(reservations.boughtChip).toBe("Куплено");
    // Story 5.9 (D-80): «Купил» и «Подарил» спрашивают первыми, «Отмена» — кнопка окна.
    expect(reservations.boughtConfirm).toBe("Купил «{title}»?");
    expect(reservations.givenConfirm).toBe("Подарил «{title}»?");
    expect(reservations.cancel).toBe("Отмена");

    // D-57: one switch, no disclosure — «Кто видит, что это я» is gone.
    expect(reservations.visibility.others).toBe("Показывать другим гостям, что дарю я");
    // CLE-124/D-49: the owner switch and its hint are gone.
    expect(Object.keys(reservations.visibility)).toEqual(["others"]);

    expect(reservations.extend).toBe("Продлить до…");
    expect(reservations.extendCaption).toBe("Не позже {max}");
    expect(reservations.release).toBe("Снять бронь");
    // CLE-124/S9b-3 (§10.3, §10.6): «Подарил» and the release run-off under the date.
    expect(reservations.given).toBe("Подарил");
    expect(reservations.dueNote).toBe(
      "Если не продлить, бронь снимется через 7 дней после этой даты",
    );

    for (const value of Object.values(reservations)) {
      if (typeof value === "string") expect(value.length).toBeGreaterThan(0);
    }
    for (const value of Object.values(reservations.visibility)) {
      expect(value.length).toBeGreaterThan(0);
    }
  });

  it("substitutes the day, the nick, the title and the max day exactly once", () => {
    const reservations = getMessages("ru").app.reservations;

    expect(reservations.due.replace("{date}", "08.12")).toBe("до 08.12");
    expect(reservations.owner.replace("{nick}", "anna")).toBe("для @anna");
    expect(reservations.openGift.replace("{title}", "Наушники")).toBe(
      "Открыть желание «Наушники»",
    );
    expect(reservations.extendCaption.replace("{max}", "20.12.2026")).toBe(
      "Не позже 20.12.2026",
    );
    expect(reservations.boughtConfirm.replace("{title}", "Наушники")).toBe(
      "Купил «Наушники»?",
    );
    expect(reservations.givenConfirm.replace("{title}", "Наушники")).toBe(
      "Подарил «Наушники»?",
    );
  });

  /** New texts of 5.5 that no source in epics/EXPERIENCE/DESIGN approved. */
  it("marks the three new texts of Story 5.5", () => {
    const reservations = getMessages("ru").app.reservations;

    expect(reservations.pageTitle.endsWith("{brand}")).toBe(true);
    expect(reservations.loading).toBe("Загружаем брони");
    expect(reservations.openGift).toContain("«{title}»");
  });

  /**
   * CLE-124/S9b-3 (§10.6, §10.7): the old «Срок истёк · ждём ответа владельца»
   * and «Ждёт подтверждения» are gone, and the guests' stages are neuter.
   */
  it("keeps the holder and guest stage labels of «Подписи брони»", () => {
    const gift = getMessages("ru").app.gift;

    expect(gift.detail.phase).toEqual({
      ACTIVE: "Вы берёте · до {date}",
      AWAITING_GIVER: "Срок истёк",
      AWAITING_OWNER: "Срок истёк",
      GIVEN: "Подарено",
    });
    expect(gift.detail.reservationLabel).toEqual({
      BOUGHT: "Куплено",
      GIVEN: "Подарено",
    });
  });
});

/**
 * Story 5.4: удаление забронированного желания. D-49 (CLE-124) убрал подсказку
 * правки, тела confirm про бронь и тост о брони: владелец не знает о брони.
 * Прежние строки удаления («Удалить «{title}»?», «Удалить», «Отмена»,
 * «Удаляем…», «Желание удалено.») не меняются.
 */
describe("reserved wish editing and deletion copy", () => {
  it("block confirm does not mention a reservation", () => {
    const body = getMessages("ru").app.friends.block.body;

    expect(body).toBe("Вы перестанете видеть друг друга, дружба и подписки удалятся.");
    expect(body).not.toContain("бронь");
  });

  it("no longer carries the edit notice of a reserved wish", () => {
    const { giftForm } = getMessages("ru").app;

    expect("notice" in giftForm).toBe(false);
    expect("quantityLocked" in giftForm.field).toBe(false);
    expect("quantityLocked" in giftForm.error).toBe(false);
  });

  it("keeps the plain delete texts and drops the two reservation bodies", () => {
    const { delete: remove } = getMessages("ru").app.giftForm;

    expect(remove.action).toBe("Удалить желание");
    expect(remove.confirmTitle).toBe("Удалить «{title}»?");
    expect(remove.confirmBody).toBe("Желание исчезнет из вишлиста. Это нельзя отменить.");
    expect(remove.confirm).toBe("Удалить");
    expect(remove.cancel).toBe("Отмена");
    expect(remove.deleting).toBe("Удаляем…");
    expect("reservedBody" in remove).toBe(false);
    expect("reservedBoughtBody" in remove).toBe(false);
    expect(getMessages("ru").app.giftForm.toast.deleted).toBe("Желание удалено.");
    expect("reserved" in getMessages("ru").app.gift.toast).toBe(false);

    for (const text of Object.values(remove)) {
      expect(text.length).toBeGreaterThan(0);
    }
  });

  it("substitutes the title exactly once in the confirm question", () => {
    const remove = getMessages("ru").app.giftForm.delete;

    expect(remove.confirmTitle.replace("{title}", "Наушники")).toBe(
      "Удалить «Наушники»?",
    );
  });
});

/**
 * D-49 (CLE-124), S8: one neutral owner warning before «Изменить», «Удалить» and
 * a visibility narrowing. The texts are `EXPERIENCE.md` → Interaction Primitives,
 * word for word; none of them depends on a reservation.
 */
describe("owner change warning copy", () => {
  it("has the edit question verbatim", () => {
    const edit = getMessages("ru").app.giftForm.surpriseWarning.edit;

    expect(edit.title).toBe("Изменить желание?");
    expect(edit.body).toBe(
      "Кто-то мог уже забронировать или купить этот подарок. Если вы измените желание, даритель получит уведомление.",
    );
    expect(edit.confirm).toBe("Изменить");
    expect(edit.cancel).toBe("Отмена");
  });

  it("has the delete question verbatim, with the wish name", () => {
    const remove = getMessages("ru").app.giftForm.surpriseWarning.delete;

    expect(remove.title).toBe("Удалить «{title}»?");
    expect(remove.title.replace("{title}", "Наушники")).toBe("Удалить «Наушники»?");
    expect(remove.body).toBe(
      "Кто-то мог уже забронировать или купить этот подарок. Даритель получит уведомление. Это нельзя отменить.",
    );
    expect(remove.confirm).toBe("Удалить");
    expect(remove.cancel).toBe("Отмена");
  });

  it("has the visibility question verbatim, with the wish name", () => {
    const visibility = getMessages("ru").app.giftForm.surpriseWarning.visibility;

    expect(visibility.title).toBe("Изменить, кто видит «{title}»?");
    expect(visibility.title.replace("{title}", "Наушники")).toBe(
      "Изменить, кто видит «Наушники»?",
    );
    expect(visibility.body).toBe(
      "Кто-то мог уже забронировать или купить этот подарок. Если он перестанет видеть желание, бронь снимется.",
    );
    expect(visibility.confirm).toBe("Изменить");
    expect(visibility.cancel).toBe("Отмена");
  });

  it("opens with the same sentence in all three questions", () => {
    const warning = getMessages("ru").app.giftForm.surpriseWarning;

    for (const kind of ["edit", "delete", "visibility"] as const) {
      expect(warning[kind].body.startsWith("Кто-то мог уже забронировать или купить этот подарок.")).toBe(
        true,
      );
    }
  });
});

/**
 * CLE-129/T9.1 (FR-56): два письма смены email. Ссылка и адрес подставляются
 * кодом, поэтому в каталоге только тексты с `{brand}`, `{email}` и `{support}`.
 */
describe("email change copy", () => {
  it("names the confirmation and the notice in the letter catalog", () => {
    const { email } = getWebMessages("ru");

    expect(email.emailChange.subject.endsWith("— {brand}")).toBe(true);
    expect(email.emailChanged.subject.endsWith("— {brand}")).toBe(true);
    expect(email.emailChange.text).toContain("только после перехода");
    expect(email.emailChanged.text).toContain("{email}");
    expect(email.emailChanged.text).toContain("{support}");
    expect(email.emailChange.action.length).toBeGreaterThan(0);
    for (const text of [email.emailChange.text, email.emailChanged.text]) {
      expect(text.length).toBeGreaterThan(0);
    }
  });
});

/**
 * Story 7.6 (FR-38): the personal-date letter subject is letter-only copy.
 * It names the Friend, the owner's label and the day, and stays out of the
 * client catalog (CLE-141/S0-1).
 */
describe("personal date letter copy", () => {
  it("keeps the subject in the email catalog with its placeholders", () => {
    const { email } = getWebMessages("ru");

    expect(email.notificationDateCustomSubject).toBe("У {person} «{dateTitle}» {date} — {brand}");
    expect(JSON.stringify(getMessages("ru"))).not.toContain("notificationDateCustomSubject");
  });
});

describe("error catalog", () => {
  it("covers every error code and reason with non-empty text", () => {
    const { code, reason } = getMessages("ru").common.errors;
    expect(Object.keys(code).sort()).toEqual([...ERROR_CODES].sort());
    expect(Object.keys(reason).sort()).toEqual([...ERROR_REASONS].sort());
    for (const text of [...Object.values(code), ...Object.values(reason)]) {
      expect(text.length).toBeGreaterThan(0);
    }
    const app = getMessages("ru").app.form;
    expect(app.passwordRules).toContain(String(PASSWORD_MIN));
    expect(reason.PASSWORD_TOO_SHORT).toBe(app.passwordRules);
    expect(reason.PASSWORD_TOO_LONG).toContain(String(PASSWORD_MAX));
  });
});
