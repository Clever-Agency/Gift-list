// @vitest-environment happy-dom
import { getMessages, safeNextPath, type NotificationItem } from "@gift-list/contracts";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { IntlProvider } from "use-intl";
import { beforeEach, expect, it, vi } from "vitest";
import NotificationsScreen from "../../app/(app)/notifications";
import { NotificationBadgeContext } from "@/navigation/notification-badge";
import { controls, dialogElement, settle, typeInto } from "@/test/dom";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(function makeMocks() {
  return {
    session: { ready: false },
    params: { id: "emailed-item" as string | undefined },
    focus: { run: undefined as React.EffectCallback | undefined },
    replace: vi.fn(),
    navigate: vi.fn(),
    mark: vi.fn(),
    fetchFeed: vi.fn(),
    fetchItem: vi.fn(),
    submit: vi.fn(),
    refresh: vi.fn(),
  };
});

vi.mock("expo-symbols", function symbols() {
  return { SymbolView: function DecorativeSymbol() { return null; } };
});
vi.mock("expo-linking", function linking() {
  return { openURL: vi.fn() };
});
vi.mock("react-native-safe-area-context", async function safeArea() {
  const { createElement } = await import("react");
  return {
    SafeAreaView: function TestSafeArea({ children }: { children?: React.ReactNode }) {
      return createElement("div", null, children);
    },
    useSafeAreaInsets: function noInsets() {
      return { top: 0, right: 0, bottom: 0, left: 0 };
    },
  };
});

vi.mock("expo-router", async function routerModule() {
  const { useEffect } = await import("react");
  return {
    router: { replace: mocks.replace, navigate: mocks.navigate },
    useLocalSearchParams: function params() { return mocks.params; },
    useFocusEffect: function useFocusEffect(effect: React.EffectCallback) {
      useEffect(function focused() {
        mocks.focus.run = effect;
        return effect();
      }, [effect]);
    },
    usePathname: function pathname() { return "/notifications"; },
    Stack: { Screen: function TestScreen() { return null; } },
  };
});
vi.mock("@/session/auth-context", function authModule() {
  return {
    useAuth: function session() {
      return { state: mocks.session.ready ? { status: "ready", user: { id: "recipient", name: "Мария", nick: "maria", timeZone: "UTC" } } : { status: "anonymous" } };
    },
  };
});
vi.mock("@/api/notifications", function api() {
  return {
    fetchNotification: mocks.fetchItem,
    fetchNotifications: mocks.fetchFeed,
    markNotificationRead: mocks.mark,
    submitNotificationAction: mocks.submit,
  };
});

function render() {
  return (
    <IntlProvider locale="ru" messages={getMessages("ru")} timeZone="UTC">
      <NotificationBadgeContext.Provider value={{ count: 1, refresh: mocks.refresh }}>
        <NotificationsScreen />
      </NotificationBadgeContext.Provider>
    </IntlProvider>
  );
}

beforeEach(function reset() {
  vi.resetAllMocks();
  mocks.session.ready = false;
  mocks.params.id = "emailed-item";
  mocks.focus.run = undefined;
});

it("returns through login to the selected record and reads it only after an explicit press", async function emailReturn() {
  const item: NotificationItem = {
    id: "emailed-item",
    createdAt: "2026-11-24T13:30:00.000Z",
    readAt: null,
    href: null,
    event: { kind: "UNKNOWN" },
  };
  mocks.fetchFeed.mockResolvedValue({ items: [], unread: 1, nextCursor: null });
  mocks.fetchItem.mockResolvedValue(item);
  mocks.mark.mockResolvedValue({ ok: true, data: { id: item.id } });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function anonymous() { root.render(render()); });
    expect(mocks.replace).toHaveBeenCalledWith({
      pathname: "/login",
      params: { next: "/notifications?id=emailed-item" },
    });
    const { next } = mocks.replace.mock.calls[0]![0].params;
    expect(safeNextPath(next)).toBe(next);
    expect(mocks.fetchItem).not.toHaveBeenCalled();

    mocks.session.ready = true;
    await act(async function authenticated() { root.render(render()); });
    expect(mocks.fetchItem).toHaveBeenCalledWith(item.id);
    expect(container.textContent).toContain("У вас новое уведомление");
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(mocks.mark).not.toHaveBeenCalled();

    const row = container.querySelector<HTMLElement>('[role="button"][aria-label^="Новое"]');
    expect(row).not.toBeNull();
    await act(async function explicitlyMarkRead() { row?.click(); });
    expect(mocks.mark).toHaveBeenCalledOnce();
    expect(mocks.mark).toHaveBeenCalledWith(item.id);
    expect(mocks.refresh).toHaveBeenCalledOnce();
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
    mocks.session.ready = false;
  }
});


it("opens the selected record independently when the feed request later fails", async function selectedWithoutFeed() {
  mocks.session.ready = true;
  let finishFeed: (value: null) => void = function noop() {};
  mocks.fetchFeed.mockReturnValue(new Promise(function pending(resolve) {
    finishFeed = resolve;
  }));
  mocks.fetchItem.mockResolvedValue({
    id: "emailed-item", createdAt: "2026-11-24T13:30:00.000Z", readAt: null,
    href: null, event: { kind: "UNKNOWN" },
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("У вас новое уведомление");
    await act(async function failFeed() { finishFeed(null); });
    expect(container.textContent).toContain("Не удалось загрузить уведомления");
    expect(container.textContent).toContain("У вас новое уведомление");
    mocks.fetchFeed.mockResolvedValue({ items: [], nextCursor: null });
    await act(async function refocus() { mocks.focus.run?.(); });
    expect(mocks.fetchFeed).toHaveBeenCalledTimes(2);
    expect(container.textContent).not.toContain("Не удалось загрузить уведомления");
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

it("reports failure to fetch the selected record while rendering the feed", async function selectedError() {
  mocks.session.ready = true;
  mocks.fetchFeed.mockResolvedValue({ items: [], nextCursor: null });
  mocks.fetchItem.mockResolvedValue(null);
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("Не удалось открыть уведомление из ссылки");
    expect(container.textContent).toContain("Пока тихо");
    expect(container.textContent).not.toContain("Не удалось загрузить уведомления");
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

it("marks bought once and never offers clearing the mark from the same notice", async function markBoughtThenExtend() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  let bought = false;
  mocks.fetchFeed.mockImplementation(async function currentFeed() {
    return {
      items: [{
        id: "due-item", createdAt: "2026-11-24T13:30:00.000Z", readAt: null, href: null,
        event: { kind: "RESERVATION_DUE", giftId: "gift", titleSnapshot: "Плед", actionable: true, bought },
      }],
      nextCursor: null,
    };
  });
  mocks.submit.mockImplementation(async function mutate(id, command) {
    bought = command.action === "bought";
    return { ok: true, data: { id } };
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(document.querySelector('input[type="date"]')).toBeNull();
    await press("Купил, ещё не вручил");
    // D-80 / правило 5: первое нажатие только спрашивает — ничего не уходит.
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(dialogElement()?.textContent).toContain("Купил «Плед»?");
    expect(dialogElement()?.textContent).toContain("Отменить это действие будет нельзя.");
    await pressDialog("Отмена");
    expect(mocks.submit).not.toHaveBeenCalled();
    // Закрытое окно возвращает фокус на кнопку уведомления, с которой его открыли.
    await settle(220);
    expect(document.activeElement?.getAttribute("aria-label")).toBe("Купил, ещё не вручил");
    await press("Купил, ещё не вручил");
    await pressDialog("Купил");
    expect(mocks.submit).toHaveBeenCalledExactlyOnceWith("due-item", { action: "bought" });
    const date = document.querySelector<HTMLInputElement>('input[type="date"]');
    expect(date).not.toBeNull();
    const initialDate = date!.value;
    await typeInto(date!, date!.min);
    expect(date?.value).not.toBe(initialDate);
    await pressDialog("Отмена");
    await press("Продлить до…");
    expect(document.querySelector<HTMLInputElement>('input[type="date"]')?.value).toBe(initialDate);
    await pressDialog("Отмена");
    // D-80 (FR-64): «Купил» is one-way — neither a clear button nor a second press.
    expect(container.textContent).not.toContain("Снять отметку «Купил»");
    expect(container.textContent).not.toContain("Купил, ещё не вручил");
    expect(mocks.submit).toHaveBeenCalledTimes(1);
    await press("Продлить до…");
    const reopened = document.querySelector<HTMLInputElement>('input[type="date"]')!;
    const dueOn = reopened.min;
    await typeInto(reopened, dueOn);
    await pressDialog("Подтвердить");
    expect(mocks.submit).toHaveBeenLastCalledWith("due-item", { action: "extend", dueOn });
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

/**
 * CLE-124/S9b-3 (§10.2, §10.4): the reminder arrives before the deadline, so it
 * keeps «Продлить до…» and adds «Подарил»; the expiry notice keeps «Подарил» but
 * loses the extension.
 */
it("напоминание до срока оставляет «Продлить до…», а «Срок истёк» — нет", async function dueActions() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "reminder", createdAt: "2026-11-24T13:30:00.000Z", readAt: null, href: null,
      event: {
        kind: "RESERVATION_DUE", giftId: "gift", titleSnapshot: "Плед", actionable: true,
        dueAt: "2999-01-01T21:00:00.000Z", timeZone: "UTC", reminder: true,
      },
    }],
    nextCursor: null,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("снимется через 7 дней после этой даты");
    for (const label of ["Подарил", "Купил, ещё не вручил", "Продлить до…", "Снять бронь"]) {
      expect(actionButton(label), `кнопка «${label}»`).toBeDefined();
    }

    mocks.fetchFeed.mockResolvedValue({
      items: [{
        id: "due", createdAt: "2026-11-24T13:30:00.000Z", readAt: null, href: null,
        event: {
          kind: "RESERVATION_DUE", giftId: "gift", titleSnapshot: "Плед", actionable: true,
          dueAt: "2020-01-01T21:00:00.000Z", timeZone: "UTC",
        },
      }],
      nextCursor: null,
    });
    await act(async function refocus() { mocks.focus.run?.(); });
    expect(container.textContent).toContain("Если ничего не сделать, бронь снимется");
    for (const label of ["Подарил", "Купил, ещё не вручил", "Снять бронь"]) {
      expect(actionButton(label), `кнопка «${label}»`).toBeDefined();
    }
    expect(actionButton("Продлить до…")).toBeUndefined();
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

it("«Подарил» из уведомления отправляет действие given (Story 5.7)", async function markGiven() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "due", createdAt: "2026-11-24T13:30:00.000Z", readAt: null, href: null,
      event: {
        kind: "RESERVATION_DUE", giftId: "gift", titleSnapshot: "Плед", actionable: true,
        dueAt: "2020-01-01T21:00:00.000Z", timeZone: "UTC",
      },
    }],
    nextCursor: null,
  });
  mocks.submit.mockResolvedValue({ ok: true, data: { id: "due" } });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    await press("Подарил");
    // «Подарил» необратим: сначала окно «Отменить будет нельзя» (D-80).
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(dialogElement()?.textContent).toContain("Подарил «Плед»?");
    await pressDialog("Подарил");
    expect(mocks.submit).toHaveBeenCalledExactlyOnceWith("due", { action: "given" });
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

/**
 * Story 6.6 (D-26, D-49): the wish-expiry notice has two variants — the released
 * one only states the fact, the kept one offers the same «Подарил» action.
 */
it("показывает срок желания и предлагает «Подарил» только при сохранённой брони", async function wishExpiryNotices() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.submit.mockResolvedValue({ ok: true, data: { id: "kept" } });
  function feed(event: NotificationItem["event"], id = "notice") {
    return { items: [{ id, createdAt: "2026-11-24T13:30:00.000Z", readAt: null, href: null, event }], nextCursor: null };
  }
  mocks.fetchFeed.mockResolvedValue(feed({
    kind: "WISH_EXPIRY_SOON", giftId: "gift", titleSnapshot: "Плед",
  }));
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("Срок желания «Плед» через 3 дня");
    expect(actionButton("Подарил")).toBeUndefined();

    mocks.fetchFeed.mockResolvedValue(feed({
      kind: "WISH_EXPIRY", giftId: "gift", titleSnapshot: "Плед", released: true, actionable: false,
    }));
    await act(async function refocus() { mocks.focus.run?.(); });
    expect(container.textContent).toContain("Срок желания «Плед» вышел, бронь снята");
    expect(actionButton("Подарил")).toBeUndefined();
    expect(container.textContent).not.toContain("Даритель уже ответил");

    mocks.fetchFeed.mockResolvedValue(feed({
      kind: "WISH_EXPIRY", giftId: "gift", titleSnapshot: "Плед", released: false, actionable: true,
    }, "kept"));
    await act(async function kept() { mocks.focus.run?.(); });
    expect(container.textContent).toContain("Если уже подарили — отметьте «Подарил»");
    await press("Подарил");
    await pressDialog("Подарил");
    expect(mocks.submit).toHaveBeenCalledExactlyOnceWith("kept", { action: "given" });

    mocks.fetchFeed.mockResolvedValue(feed({
      kind: "WISH_EXPIRY", giftId: "gift", titleSnapshot: "Плед", released: false, actionable: false,
    }, "stale"));
    await act(async function stale() { mocks.focus.run?.(); });
    expect(actionButton("Подарил")).toBeUndefined();
    expect(container.textContent).toContain("Даритель уже ответил");
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

it("позднее продление из уведомления называет срок, а не «даритель ответил»", async function lateExtend() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "reminder", createdAt: "2026-11-24T13:30:00.000Z", readAt: null, href: null,
      event: {
        kind: "RESERVATION_DUE", giftId: "gift", titleSnapshot: "Плед", actionable: true,
        dueAt: "2999-01-01T21:00:00.000Z", timeZone: "UTC", reminder: true,
      },
    }],
    nextCursor: null,
  });
  mocks.submit.mockResolvedValue({
    ok: false,
    code: "CONFLICT",
    message: "The reservation deadline has passed",
    reason: "RESERVATION_DUE_PASSED",
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    await press("Продлить до…");
    await press("Подтвердить");
    expect(container.textContent).toContain("Срок брони прошёл — продлить уже нельзя.");
    expect(container.textContent).not.toContain("Даритель уже ответил");
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

/**
 * Story 7.3 (FR-34): the birthday reminder names the Friend and the day without
 * a year, shows the open-wish summary and opens the Friend's profile.
 */
it("показывает день рождения друга и открывает его профиль", async function friendBirthday() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "birthday",
      createdAt: "2026-11-24T13:30:00.000Z",
      readAt: "2026-11-24T13:31:00.000Z",
      href: "/u/anya",
      event: {
        kind: "DATE_FRIEND",
        personName: "Аня",
        personNick: "anya",
        date: "2026-03-14",
        count: 4,
        titles: ["Плед", "Книга", "Наушники"],
      },
    }],
    nextCursor: null,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("У Аня день рождения 14.03");
    expect(container.textContent).toContain("Открытых желаний: 4");
    expect(container.textContent).toContain("«Плед», «Книга», «Наушники»");

    const row = container.querySelector<HTMLElement>('[role="button"][aria-label^="У Аня"]');
    expect(row).not.toBeNull();
    await act(async function openProfile() { row?.click(); });
    expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith("/u/anya");
    expect(mocks.mark).not.toHaveBeenCalled();
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

/**
 * CLE-155 (D-79, Story 6.10): the notice about a person shows the person — the
 * avatar with the initials of `personName` — and not the «люди» glyph. The
 * screen still opens the person's profile by the row.
 */
it("показывает инициалы человека в уведомлении о дружбе", async function friendInitials() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "friend-invite",
      createdAt: "2026-11-24T13:30:00.000Z",
      readAt: null,
      href: "/u/anna",
      event: { kind: "FRIEND_INVITE", personName: "Анна Ковалёва", personNick: "anna" },
    }],
    nextCursor: null,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("Анна Ковалёва хочет добавить вас в друзья");
    expect(container.textContent).toContain("АК");
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

/**
 * Story 6.10 (D-79, п. 21): read or unread is an envelope that never presses —
 * the closed `Mail` while unread and the open `MailOpen` once read. There is no
 * colour dot any more.
 */
it("показывает закрытый конверт у непрочитанного и открытый у прочитанного", async function envelopes() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [
      {
        id: "unread",
        createdAt: "2026-11-24T13:30:00.000Z",
        readAt: null,
        href: "/u/anna",
        event: { kind: "FRIEND_INVITE", personName: "Анна Ковалёва", personNick: "anna" },
      },
      {
        id: "read",
        createdAt: "2026-11-23T09:00:00.000Z",
        readAt: "2026-11-23T09:05:00.000Z",
        href: "/u/olga",
        event: { kind: "FRIEND_ACCEPT", personName: "Ольга Ли", personNick: "olga" },
      },
    ],
    nextCursor: null,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    const closed = container.querySelector<HTMLElement>("[data-testid='notification-unread-envelope-unread']");
    const open = container.querySelector<HTMLElement>("[data-testid='notification-read-envelope-read']");
    expect(closed, "закрытый конверт непрочитанного").not.toBeNull();
    expect(open, "открытый конверт прочитанного").not.toBeNull();
    expect(container.querySelector("[data-testid='notification-unread-envelope-read']")).toBeNull();
    expect(container.querySelector("[data-testid='notification-read-envelope-unread']")).toBeNull();
    expect(closed?.getAttribute("aria-hidden")).toBe("true");
    expect(open?.getAttribute("aria-hidden")).toBe("true");
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

/**
 * Story 7.6 (FR-38): the personal-date reminder names the Friend, the owner's
 * label and the day without a year, and opens the Friend's profile.
 */
it("показывает личную дату друга и открывает его профиль", async function friendPersonalDate() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "personal-date",
      createdAt: "2026-11-24T13:30:00.000Z",
      readAt: "2026-11-24T13:31:00.000Z",
      href: "/u/anya",
      event: {
        kind: "DATE_CUSTOM",
        personName: "Аня",
        personNick: "anya",
        date: "2026-12-11",
        dateTitle: "Годовщина",
      },
    }],
    nextCursor: null,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("У Аня скоро «Годовщина» — 11.12");

    const row = container.querySelector<HTMLElement>('[role="button"][aria-label^="У Аня"]');
    expect(row).not.toBeNull();
    await act(async function openProfile() { row?.click(); });
    expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith("/u/anya");
    expect(mocks.mark).not.toHaveBeenCalled();
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

/**
 * Story 7.4 (FR-35): the owner's own birthday reminder asks to update the
 * wishlist and opens «Мой вишлист» (`/`), not the notification page.
 */
it("показывает напоминание о своём ДР и открывает «Мой вишлист»", async function ownBirthday() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "own-birthday",
      createdAt: "2026-11-24T13:30:00.000Z",
      readAt: "2026-11-24T13:31:00.000Z",
      href: "/",
      event: { kind: "DATE_OWN" },
    }],
    nextCursor: null,
  });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    expect(container.textContent).toContain("Скоро ваш день рождения — обновите вишлист");

    const row = container.querySelector<HTMLElement>('[role="button"][aria-label^="Скоро ваш день рождения"]');
    expect(row).not.toBeNull();
    await act(async function openWishlist() { row?.click(); });
    expect(mocks.navigate).toHaveBeenCalledExactlyOnceWith("/");
    expect(mocks.mark).not.toHaveBeenCalled();
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

it("не открывает уведомление без сети и говорит о потере соединения", async function markReadNetwork() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "unread", createdAt: "2026-11-24T13:30:00.000Z", readAt: null,
      href: "/gifts/gift", event: { kind: "UNKNOWN" },
    }],
    nextCursor: null,
  });
  mocks.mark.mockResolvedValue({ ok: false, network: true });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    const row = container.querySelector<HTMLElement>('[role="button"][aria-label^="Новое"]');
    expect(row).not.toBeNull();
    await act(async function openWithoutNetwork() { row?.click(); });
    expect(container.textContent).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(container.textContent).not.toContain("Не получилось. Попробуйте ещё раз.");
    expect(mocks.navigate).not.toHaveBeenCalled();
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

it("без сети действие в уведомлении говорит о потере соединения, а не «даритель ответил»", async function actionNetwork() {
  mocks.session.ready = true;
  mocks.params.id = undefined;
  mocks.fetchFeed.mockResolvedValue({
    items: [{
      id: "due", createdAt: "2026-11-24T13:30:00.000Z", readAt: null, href: null,
      event: {
        kind: "RESERVATION_DUE", giftId: "gift", titleSnapshot: "Плед", actionable: true,
        dueAt: "2020-01-01T21:00:00.000Z", timeZone: "UTC",
      },
    }],
    nextCursor: null,
  });
  mocks.submit.mockResolvedValue({ ok: false, network: true });
  const container = document.createElement("div");
  document.body.append(container);
  const root = createRoot(container);
  try {
    await act(async function show() { root.render(render()); });
    await press("Подарил");
    await pressDialog("Подарил");
    expect(container.textContent).toContain("Нет соединения. Попробуйте ещё раз.");
    expect(container.textContent).not.toContain("Даритель уже ответил");
  } finally {
    await act(async function remove() { root.unmount(); });
    container.remove();
  }
});

async function press(label: string) {
  const button = actionButton(label);
  expect(button).toBeDefined();
  await act(async function click() { button?.click(); });
}

/** The control whose accessible name is the label; notifications actions have no text. */
function actionButton(label: string): HTMLElement | undefined {
  return Array.from(document.querySelectorAll<HTMLElement>('[role="button"]')).find(
    element => element.getAttribute("aria-label") === label,
  );
}

/**
 * A press inside the open layer: the dialog is portalled to `document.body`, so the
 * page container and `actionButton` can see the row behind it, not the layer.
 */
async function pressDialog(label: string) {
  const dialog = dialogElement();
  expect(dialog, "открытое окно").not.toBeNull();
  const button = controls(dialog ?? undefined).find(
    (node) => node.getAttribute("aria-label") === label,
  );
  expect(button, `кнопка «${label}» в окне`).toBeDefined();
  await act(async function click() { button?.click(); });
}
