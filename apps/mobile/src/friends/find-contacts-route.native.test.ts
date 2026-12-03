import { describe, expect, it } from "vitest";
import { findContactsRoute } from "./find-contacts-route.native";

describe("find-contacts route (phone)", () => {
  it("открывает экран сверки контактов", () => {
    expect(findContactsRoute()).toBe("/community/contacts");
  });
});
