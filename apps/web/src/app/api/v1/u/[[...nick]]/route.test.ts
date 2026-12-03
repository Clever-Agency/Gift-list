import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const { getSession, findUser, findList, findManyGifts, relationsBetween, readProfileRelationship, readProfileInviteCooldown, readProfileSubscription } =
  vi.hoisted(() => ({
    getSession: vi.fn(),
    findUser: vi.fn(),
    findList: vi.fn(),
    findManyGifts: vi.fn(),
    relationsBetween: vi.fn(),
    readProfileRelationship: vi.fn(),
    readProfileInviteCooldown: vi.fn(),
    readProfileSubscription: vi.fn(),
  }));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/db/client", () => ({
  prisma: {
    user: { findUnique: findUser },
    list: { findUnique: findList },
    gift: { findMany: findManyGifts, count: () => Promise.resolve(0) },
    userDate: { findMany: () => Promise.resolve([]) },
    $transaction: (operations: Promise<unknown>[]) => Promise.all(operations),
  },
}));
// The pure `profileRelationFacts` stays real: the tests below pin the cooldown
// composition while only the two database readers are replaced.
vi.mock("@/lib/relationships", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/relationships")>();
  return {
    ...actual,
    relationshipReader: { relationsBetween },
    readProfileRelationship,
    readProfileInviteCooldown,
    readProfileSubscription,
  };
});

type Row = {
  id: string;
  title: string;
  description: string | null;
  priceAmount: number | null;
  priceCurrency: "USD" | "EUR" | "CNY" | "BYN" | "RUB" | null;
  linkUrl: string | null;
  visibility: "PUBLIC" | "FRIENDS" | "SECRET";
  quantity: "SINGLE" | "UNLIMITED";
  expiresOn: Date | null;
  archivedAt: Date | null;
  status: "OPEN" | "RESERVED" | "CLOSED";
  reservationPhase: "ACTIVE" | "AWAITING_GIVER" | "AWAITING_OWNER" | "GIVEN" | null;
  reservationBought: boolean;
  holderVisibleToOwner: boolean;
  holderVisibleToOthers: boolean;
  reservedBy: { id: string; nick: string; name: string } | null;
  tags: { tagId: string | null; customText: string | null; tag: { slug: string; labels: unknown } | null }[];
};

function gift(overrides: Partial<Row> & Pick<Row, "id" | "title">): Row {
  return {
    description: null,
    priceAmount: null,
    priceCurrency: null,
    linkUrl: null,
    visibility: "PUBLIC",
    quantity: "SINGLE",
    expiresOn: null,
    archivedAt: null,
    status: "OPEN",
    reservationPhase: null,
    reservationBought: false,
    holderVisibleToOwner: false,
    holderVisibleToOthers: true,
    reservedBy: null,
    tags: [],
    ...overrides,
  };
}

/** u1 owns `l1`; hidden titles must never reach a stranger or a blocked viewer. */
const rows: Row[] = [
  gift({ id: "g-public", title: "Публичное" }),
  gift({ id: "g-friends", title: "Для друзей", visibility: "FRIENDS" }),
  gift({ id: "g-secret", title: "Секрет", visibility: "SECRET" }),
  gift({ id: "g-archived", title: "Архивное", archivedAt: new Date("2026-01-01T00:00:00.000Z") }),
];

type GiftWhere = {
  listId: string;
  archivedAt?: null;
  NOT?: { archivedAt: null };
  visibility?: { in: readonly Row["visibility"][] };
};

/** Applies the SQL filters to the fixture, so a widened read leaks a title here. */
function query(where: GiftWhere): Row[] {
  if (where.listId !== "l1") return [];
  const archived = where.NOT?.archivedAt === null;
  return rows.filter((row) => {
    if ((row.archivedAt !== null) !== archived) return false;
    return where.visibility === undefined || where.visibility.in.includes(row.visibility);
  });
}

const anna = {
  id: "u1",
  name: "Анна",
  nick: "Anna",
  nickNormalized: "anna",
  email: "anna@example.com",
  // Direct `/u/:nick` must work even when search hides the person (AD-13).
  hideFromSearch: true,
  birthDay: 14,
  birthMonth: 6,
  // CLE-154: the year is stored but must never reach `/u/:nick`.
  birthYear: 1990,
  gender: "FEMALE" as const,
  country: "BY",
  about: "Люблю походы и книги.",
  // AD-29 (D-74): the three-level setting is the source of truth.
  profileVisibility: "FRIENDS" as "NOBODY" | "FRIENDS" | "EVERYONE",
};

/** The five detail fields of `anna`, without her own switch. */
const annaDetails = {
  birthDay: 14,
  birthMonth: 6,
  gender: "FEMALE",
  country: "BY",
  about: "Люблю походы и книги.",
};

const DETAIL_KEYS = ["about", "birthDay", "birthMonth", "country", "gender"];

const users = [anna];

/**
 * Calls the handler with the segments Next would pass: `["Anna"]` for a normal
 * profile, `[]` for a bare `/api/v1/u`, more than one for a malformed path.
 */
async function callRoute(segments: string[], headers: Record<string, string> = {}) {
  const { GET } = await import("./route");
  const path = segments.map((segment) => encodeURIComponent(segment)).join("/");
  const res = await GET(new Request(`http://x/api/v1/u/${path}`, { headers }), {
    params: Promise.resolve({ nick: segments }),
  });
  return { res, body: await res.json() };
}

/**
 * The whole answer of a closed cause: status, byte body and every header but
 * `Date`, which the platform always varies (AD-15 test (3)).
 */
async function closedAnswer(segments: string[]) {
  const { GET } = await import("./route");
  const path = segments.map((segment) => encodeURIComponent(segment)).join("/");
  const res = await GET(new Request(`http://x/api/v1/u/${path}`), {
    params: Promise.resolve({ nick: segments }),
  });
  const headers = [...res.headers].filter(([name]) => name !== "date");
  return { status: res.status, text: await res.text(), headers };
}

function signIn(id = "u9") {
  getSession.mockResolvedValue({ user: { id }, session: {} });
}

function relations(overrides: Partial<Record<"blocked" | "friend" | "subscriber" | "contactMatch", boolean>>) {
  return {
    blocked: false,
    friend: false,
    subscriber: false,
    contactMatch: false,
    ...overrides,
  };
}

function titles(body: { data: { gifts: { title: string }[] } }) {
  return body.data.gifts.map((card) => card.title);
}

beforeEach(() => {
  getSession.mockReset();
  findUser.mockReset();
  findList.mockReset();
  findManyGifts.mockReset();
  relationsBetween.mockReset();
  readProfileRelationship.mockReset();
  readProfileInviteCooldown.mockReset();
  readProfileSubscription.mockReset();

  getSession.mockResolvedValue(null);
  anna.profileVisibility = "FRIENDS";
  readProfileRelationship.mockResolvedValue("NONE");
  readProfileInviteCooldown.mockResolvedValue(null);
  readProfileSubscription.mockResolvedValue(false);
  findUser.mockImplementation(({ where }: { where: { nickNormalized: string } }) =>
    Promise.resolve(users.find((user) => user.nickNormalized === where.nickNormalized) ?? null),
  );
  findList.mockImplementation(({ where }: { where: { ownerId?: string } }) =>
    Promise.resolve(
      where.ownerId === "u1"
        ? { id: "l1", ownerId: "u1", publicToken: "tok-1", owner: { name: "Анна", nick: "Anna" } }
        : null,
    ),
  );
  findManyGifts.mockImplementation(({ where }: { where: GiftWhere }) => Promise.resolve(query(where)));
  relationsBetween.mockResolvedValue(relations({}));
});

describe("GET /api/v1/u/:nick", () => {
  it("answers UNAUTHENTICATED without a gifts body and without touching the database", async () => {
    const { res, body } = await callRoute(["Anna"]);

    expect(res.status).toBe(401);
    expect(body).toEqual({ ok: false, code: "UNAUTHENTICATED", message: "Authentication required" });
    expect(JSON.stringify(body)).not.toContain("gifts");
    expect(res.headers.get("cache-control")).toBe("private, no-store");
    expect(findUser).not.toHaveBeenCalled();
    expect(findList).not.toHaveBeenCalled();
    expect(findManyGifts).not.toHaveBeenCalled();
    expect(readProfileRelationship).not.toHaveBeenCalled();
  });

  it("answers an unknown nick with the closed NOT_FOUND body, without a name or a list read", async () => {
    signIn();

    const { res, body } = await callRoute(["no-such-nick"]);

    expect(res.status).toBe(404);
    expect(body).toEqual({ ok: false, code: "NOT_FOUND", message: "Not found" });
    expect(JSON.stringify(body)).not.toContain("Анна");
    expect(JSON.stringify(body)).not.toContain("anna@example.com");
    expect(findList).not.toHaveBeenCalled();
    expect(findManyGifts).not.toHaveBeenCalled();
    expect(readProfileRelationship).not.toHaveBeenCalled();
    expect(res.headers.get("cache-control")).toBe("private, no-store");
  });

  it("treats a malformed, slashed or over-segmented nick like an unknown one without a user query", async () => {
    signIn();
    const unknown = await callRoute(["no-such-nick"]);
    findUser.mockClear();
    getSession.mockClear();
    signIn();

    const malformed = [
      [],
      [""],
      ["ab"],
      ["a/b"],
      ["a\\b"],
      ["%2f"],
      ["anna!"],
      ["x".repeat(25)],
      ["Anna", "extra"],
    ];

    for (const segments of malformed) {
      const { res, body } = await callRoute(segments);
      expect(res.status, JSON.stringify(segments)).toBe(unknown.res.status);
      expect(body, JSON.stringify(segments)).toEqual(unknown.body);
      expect(res.headers.get("cache-control")).toBe("private, no-store");
    }
    expect(findUser).not.toHaveBeenCalled();
    expect(findList).not.toHaveBeenCalled();
    expect(findManyGifts).not.toHaveBeenCalled();
    expect(readProfileRelationship).not.toHaveBeenCalled();
  });

  it("finds the nick case-insensitively through nickNormalized and returns the stored nick", async () => {
    signIn();

    const { res, body } = await callRoute(["AnNa"]);

    expect(res.status).toBe(200);
    expect(findUser).toHaveBeenCalledWith({
      where: { nickNormalized: "anna" },
      select: {
        id: true,
        name: true,
        nick: true,
        birthDay: true,
        birthMonth: true,
        gender: true,
        country: true,
        about: true,
        profileVisibility: true,
      },
    });
    expect(body.data.owner).toEqual({ displayName: "Анна", nick: "Anna" });
  });

  /** D-49: the owner's own profile is the owner branch, so a reservation stays hidden. */
  it("shows the owner their own reserved wish as an open one", async () => {
    signIn("u1");
    findManyGifts.mockResolvedValue([
      gift({
        id: "g-reserved",
        title: "Забронированное",
        status: "RESERVED",
        reservationPhase: "ACTIVE",
        holderVisibleToOwner: true,
        reservedBy: { id: "u9", nick: "petr", name: "Пётр" },
      }),
    ]);

    const { body } = await callRoute(["Anna"]);

    const card = body.data.gifts[0];
    expect(card).toMatchObject({ status: "OPEN", reservedBy: null, ownerAction: null });
    expect(JSON.stringify(body)).not.toContain("Пётр");
  });

  it("shows the owner card and no gifts when there is no relation, even with hideFromSearch", async () => {
    signIn();

    const { body } = await callRoute(["Anna"]);

    expect(body).toEqual({
      ok: true,
      data: {
        access: "gifts",
        owner: { displayName: "Анна", nick: "Anna" },
        gifts: [],
        relationship: "NONE",
        subscribed: false,
      },
    });
    expect(relationsBetween).toHaveBeenCalledWith("u9", "u1");
    expect(readProfileRelationship).toHaveBeenCalledWith("u9", "u1");
    expect(readProfileSubscription).toHaveBeenCalledWith("u9", "u1");
    expect(findManyGifts).not.toHaveBeenCalled();
    expect(Object.keys(body.data)).not.toContain("publicToken");
    expect(JSON.stringify(body)).not.toContain("anna@example.com");
  });

  it("gives a friend PUBLIC and FRIENDS gifts, never SECRET, archived or the share token", async () => {
    signIn();
    relationsBetween.mockResolvedValue(relations({ friend: true }));
    readProfileRelationship.mockResolvedValue("FRIENDS");

    const { body } = await callRoute(["Anna"]);

    expect(titles(body)).toEqual(["Публичное", "Для друзей"]);
    expect(body.data.relationship).toBe("FRIENDS");
    expect(JSON.stringify(body)).not.toContain("Секрет");
    expect(JSON.stringify(body)).not.toContain("Архивное");
    expect(JSON.stringify(body)).not.toContain("anna@example.com");
    expect(Object.keys(body.data)).not.toContain("publicToken");
  });

  it("names an outgoing pending invite without opening FRIENDS wishes", async () => {
    signIn();
    readProfileRelationship.mockResolvedValue("OUTGOING_PENDING");

    const { body } = await callRoute(["Anna"]);

    expect(body.data.relationship).toBe("OUTGOING_PENDING");
    expect(body.data.gifts).toEqual([]);
    expect(titles(body)).not.toContain("Для друзей");
  });

  it("names an incoming pending invite without opening FRIENDS wishes", async () => {
    signIn();
    readProfileRelationship.mockResolvedValue("INCOMING_PENDING");

    const { body } = await callRoute(["Anna"]);

    expect(body.data.relationship).toBe("INCOMING_PENDING");
    expect(body.data.gifts).toEqual([]);
    expect(titles(body)).not.toContain("Для друзей");
  });

  it("gives a subscriber only PUBLIC gifts", async () => {
    signIn();
    relationsBetween.mockResolvedValue(relations({ subscriber: true }));

    const { body } = await callRoute(["Anna"]);

    expect(titles(body)).toEqual(["Публичное"]);
    expect(JSON.stringify(body)).not.toContain("Для друзей");
    expect(JSON.stringify(body)).not.toContain("Секрет");
  });

  it("names the viewer's own subscription without turning it into a relationship", async () => {
    signIn();
    relationsBetween.mockResolvedValue(relations({ subscriber: true }));
    readProfileSubscription.mockResolvedValue(true);

    const { body } = await callRoute(["Anna"]);

    expect(body.data.subscribed).toBe(true);
    expect(body.data.relationship).toBe("NONE");
    expect(titles(body)).toEqual(["Публичное"]);
  });

  it("gives a ContactMatch viewer only PUBLIC gifts", async () => {
    signIn();
    relationsBetween.mockResolvedValue(relations({ contactMatch: true }));

    const { body } = await callRoute(["Anna"]);

    expect(titles(body)).toEqual(["Публичное"]);
    expect(JSON.stringify(body)).not.toContain("Для друзей");
    expect(JSON.stringify(body)).not.toContain("Секрет");
  });

  it("gives the owner of the nick every visibility, including SECRET, but no email", async () => {
    signIn("u1");

    const { body } = await callRoute(["Anna"]);

    expect(titles(body)).toEqual(["Публичное", "Для друзей", "Секрет"]);
    expect(body.data.owner).toEqual({ displayName: "Анна", nick: "Anna" });
    expect(body.data.relationship).toBe("NONE");
    expect(body.data.subscribed).toBe(false);
    expect(readProfileRelationship).toHaveBeenCalledWith("u1", "u1");
    expect(readProfileSubscription).toHaveBeenCalledWith("u1", "u1");
    expect(JSON.stringify(body)).not.toContain("anna@example.com");
    expect(relationsBetween).not.toHaveBeenCalled();
  });

  describe("profile details (CLE-129/T8.2, AD-7/AD-29)", () => {
    it("gives the owner their own fields together with the switch, and never the year", async () => {
      signIn("u1");

      const { body } = await callRoute(["Anna"]);

      expect(body.data.details).toEqual({ ...annaDetails, profileVisibleToFriends: true });
      expect(Object.keys(body.data.details).sort()).toEqual(
        [...DETAIL_KEYS, "profileVisibleToFriends"].sort(),
      );
      expect(JSON.stringify(body)).not.toContain("birthYear");
      expect(body.data.owner).toEqual({ displayName: "Анна", nick: "Anna" });
    });

    it("gives an accepted friend the five fields and never the switch", async () => {
      signIn();
      relationsBetween.mockResolvedValue(relations({ friend: true }));
      readProfileRelationship.mockResolvedValue("FRIENDS");

      const { body } = await callRoute(["Anna"]);

      expect(body.data.details).toEqual(annaDetails);
      expect(Object.keys(body.data.details).sort()).toEqual(DETAIL_KEYS);
      expect(body.data).not.toHaveProperty("profileVisibleToFriends");
      expect(JSON.stringify(body)).not.toContain("profileVisibleToFriends");
    });

    it("hides the block from a friend when the owner chose «Никто»", async () => {
      anna.profileVisibility = "NOBODY";
      signIn();
      relationsBetween.mockResolvedValue(relations({ friend: true }));
      readProfileRelationship.mockResolvedValue("FRIENDS");

      const { body } = await callRoute(["Anna"]);

      expect(body.data).not.toHaveProperty("details");
      expect(JSON.stringify(body)).not.toContain("Люблю походы");
      expect(JSON.stringify(body)).not.toContain("profileVisibleToFriends");
      expect(JSON.stringify(body)).not.toContain("birthYear");
    });

    it("hides the block from a subscriber, a contact match, a stranger and a pending invite", async () => {
      signIn();
      const cases: {
        name: string;
        facts: { subscriber: boolean; contactMatch: boolean };
        relationship: string;
      }[] = [
        { name: "subscriber", facts: { subscriber: true, contactMatch: false }, relationship: "NONE" },
        { name: "contact match", facts: { subscriber: false, contactMatch: true }, relationship: "NONE" },
        { name: "stranger", facts: { subscriber: false, contactMatch: false }, relationship: "NONE" },
        {
          name: "outgoing pending invite",
          facts: { subscriber: false, contactMatch: false },
          relationship: "OUTGOING_PENDING",
        },
        {
          name: "incoming pending invite",
          facts: { subscriber: false, contactMatch: false },
          relationship: "INCOMING_PENDING",
        },
      ];

      for (const item of cases) {
        relationsBetween.mockResolvedValue(relations(item.facts));
        readProfileRelationship.mockResolvedValue(item.relationship);

        const { body } = await callRoute(["Anna"]);

        expect(body.data, item.name).not.toHaveProperty("details");
        expect(JSON.stringify(body), item.name).not.toContain("Люблю походы");
        expect(JSON.stringify(body), item.name).not.toContain("profileVisibleToFriends");
      }
    });

    it("opens the block to every signed-in viewer under «Все»: subscriber, contact match, stranger, pending invite", async () => {
      anna.profileVisibility = "EVERYONE";
      signIn();
      const cases: {
        name: string;
        facts: { subscriber: boolean; contactMatch: boolean };
        relationship: string;
      }[] = [
        { name: "subscriber", facts: { subscriber: true, contactMatch: false }, relationship: "NONE" },
        { name: "contact match", facts: { subscriber: false, contactMatch: true }, relationship: "NONE" },
        { name: "stranger", facts: { subscriber: false, contactMatch: false }, relationship: "NONE" },
        {
          name: "outgoing pending invite",
          facts: { subscriber: false, contactMatch: false },
          relationship: "OUTGOING_PENDING",
        },
        {
          name: "incoming pending invite",
          facts: { subscriber: false, contactMatch: false },
          relationship: "INCOMING_PENDING",
        },
      ];

      for (const item of cases) {
        relationsBetween.mockResolvedValue(relations(item.facts));
        readProfileRelationship.mockResolvedValue(item.relationship);

        const { body } = await callRoute(["Anna"]);

        expect(body.data.details, item.name).toEqual(annaDetails);
        expect(Object.keys(body.data.details).sort(), item.name).toEqual(DETAIL_KEYS);
        expect(JSON.stringify(body), item.name).not.toContain("profileVisibleToFriends");
        expect(JSON.stringify(body), item.name).not.toContain("birthYear");
      }
    });

    it("never answers the block to an anonymous visitor", async () => {
      anna.profileVisibility = "EVERYONE";
      const { res, body } = await callRoute(["Anna"]);

      expect(res.status).toBe(401);
      expect(JSON.stringify(body)).not.toContain("Люблю походы");
      expect(JSON.stringify(body)).not.toContain("details");
      expect(findUser).not.toHaveBeenCalled();
    });

    it("keeps the block out of a Block answer, like the rest of the profile", async () => {
      signIn();
      relationsBetween.mockResolvedValue(relations({ blocked: true }));
      // A stale accepted friendship must not open the fields through a Block.
      readProfileRelationship.mockResolvedValue("FRIENDS");

      const { res, body } = await callRoute(["Anna"]);

      expect(res.status).toBe(404);
      expect(body).toEqual({ ok: false, code: "NOT_FOUND", message: "Not found" });
      expect(JSON.stringify(body)).not.toContain("Люблю походы");
      expect(JSON.stringify(body)).not.toContain("details");
    });
  });

  it("answers a Block, an unknown nick and a malformed nick with one byte-identical 404", async () => {
    signIn();
    relationsBetween.mockResolvedValue(relations({ blocked: true }));
    // Even a stale FRIENDS fact must be discarded with the whole profile.
    readProfileRelationship.mockResolvedValue("FRIENDS");
    const blocked = await closedAnswer(["Anna"]);

    findUser.mockResolvedValue(null);
    const unknown = await closedAnswer(["no-such-nick"]);
    const malformed = await closedAnswer(["a/b"]);

    // AD-15 test (3): status, body and headers match for every hidden cause.
    expect(blocked).toEqual(unknown);
    expect(malformed).toEqual(unknown);
    expect(unknown.status).toBe(404);
    expect(unknown.text).toBe(
      JSON.stringify({ ok: false, code: "NOT_FOUND", message: "Not found" }),
    );
    expect(unknown.headers).toContainEqual(["cache-control", "private, no-store"]);
    expect(unknown.text).not.toContain("Анна");
    expect(unknown.text).not.toContain("Секрет");
    expect(findManyGifts).not.toHaveBeenCalled();
  });

  it("passes the request headers to getSession", async () => {
    signIn();

    await callRoute(["Anna"], { cookie: "sid=forged", "accept-language": "ru" });

    expect(getSession).toHaveBeenCalledWith({ headers: expect.any(Headers) });
    const [{ headers }] = getSession.mock.calls[0];
    expect(headers.get("cookie")).toBe("sid=forged");
    expect(headers.get("accept-language")).toBe("ru");
  });

  describe("profile invite cooldown (Story 4.2.2)", () => {
    it("gives the rejected sender A `rejected: true` and hours, with relationship NONE", async () => {
      signIn("u9");
      // A stale fact must not survive a live cooldown: the protocol leaves no edge.
      readProfileRelationship.mockResolvedValue("OUTGOING_PENDING");
      readProfileInviteCooldown.mockResolvedValue({ hours: 5, rejected: true });

      const { body } = await callRoute(["Anna"]);

      expect(readProfileInviteCooldown).toHaveBeenCalledWith("u9", "u1");
      expect(body.data.inviteCooldown).toEqual({ hours: 5, rejected: true });
      expect(body.data.relationship).toBe("NONE");
    });

    it("gives the rejecting recipient B hours without the rejected word", async () => {
      signIn("u9");
      readProfileRelationship.mockResolvedValue("NONE");
      readProfileInviteCooldown.mockResolvedValue({ hours: 5, rejected: false });

      const { body } = await callRoute(["Anna"]);

      expect(body.data.inviteCooldown).toEqual({ hours: 5, rejected: false });
      expect(body.data.inviteCooldown).not.toHaveProperty("reason");
      expect(JSON.stringify(body)).not.toContain("отклонено");
    });

    it.each([true, false])("возвращает дружбу при активной паузе (rejected=%s)", async function readFriend(rejected) {
      signIn("u9");
      readProfileRelationship.mockResolvedValue("FRIENDS");
      readProfileInviteCooldown.mockResolvedValue({ hours: 1, rejected });

      const { body } = await callRoute(["Anna"]);

      expect(body.data.relationship).toBe("FRIENDS");
      expect(body.data).not.toHaveProperty("inviteCooldown");
    });

    it("omits the field when there is no live cooldown", async () => {
      signIn("u9");

      const { body } = await callRoute(["Anna"]);

      expect(body.data).not.toHaveProperty("inviteCooldown");
      expect(body.data.relationship).toBe("NONE");
    });

    it("discards a live cooldown with a Block, like the rest of the profile", async () => {
      signIn("u9");
      relationsBetween.mockResolvedValue(relations({ blocked: true }));
      readProfileInviteCooldown.mockResolvedValue({ hours: 5, rejected: true });

      const { res, body } = await callRoute(["Anna"]);

      expect(res.status).toBe(404);
      expect(body).toEqual({ ok: false, code: "NOT_FOUND", message: "Not found" });
      expect(JSON.stringify(body)).not.toContain("inviteCooldown");
      expect(JSON.stringify(body)).not.toContain("hours");
    });

    it("does not ask for a cooldown without a session", async () => {
      const { res } = await callRoute(["Anna"]);

      expect(res.status).toBe(401);
      expect(readProfileInviteCooldown).not.toHaveBeenCalled();
    });
  });

  it("keeps the AD-12 envelope for unsupported methods", async () => {
    const { POST } = await import("./route");
    const res = await POST();

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ ok: false, code: "NOT_FOUND", message: "Not found" });
  });
});
