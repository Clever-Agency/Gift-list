import { beforeEach, describe, expect, it, vi } from "vitest";
import { getContactsAccess, readContactPhones } from "./contacts.native";

const book = vi.hoisted(function mockContacts() {
  return {
    getAllDetails: vi.fn(),
    getPermissionsAsync: vi.fn(),
    requestPermissionsAsync: vi.fn(),
  };
});

vi.mock("expo-contacts", function contactAdapter() {
  return {
    Contact: { getAllDetails: book.getAllDetails },
    ContactField: { PHONES: "phones" },
    getPermissionsAsync: book.getPermissionsAsync,
    requestPermissionsAsync: book.requestPermissionsAsync,
  };
});
vi.mock("react-native", function device() { return {}; });

beforeEach(function resetBook() {
  vi.resetAllMocks();
});

describe("адресная книга на телефоне", function nativeAddressBook() {
  it("запрашивает только телефоны, пропускает местные номера и объединяет дубли", async function readNumbers() {
    book.getAllDetails.mockResolvedValue([
      { givenName: "Лена", phones: [{ number: "+1 (202) 555-0101" }, { number: "2025550101" }] },
      { phones: [{ number: "+12025550101" }, { number: "+375 29 123 45 67" }, null].filter(Boolean) },
      {},
    ]);

    await expect(readContactPhones()).resolves.toEqual(["+12025550101", "+375291234567"]);
    expect(book.getAllDetails).toHaveBeenCalledExactlyOnceWith(["phones"]);
  });

  it("различает частичный доступ, полный доступ и отказ", async function permissionStates() {
    book.getPermissionsAsync.mockResolvedValueOnce({ accessPrivileges: "limited", granted: false });
    await expect(getContactsAccess()).resolves.toBe("limited");
    expect(book.requestPermissionsAsync).not.toHaveBeenCalled();

    book.getPermissionsAsync.mockResolvedValueOnce({ accessPrivileges: "all", granted: true });
    await expect(getContactsAccess()).resolves.toBe("all");
    book.getPermissionsAsync.mockResolvedValueOnce({ status: "undetermined", canAskAgain: true });
    await expect(getContactsAccess()).resolves.toBe("ask");
    book.getPermissionsAsync.mockResolvedValueOnce({ status: "denied", canAskAgain: true });
    await expect(getContactsAccess()).resolves.toBe("deniedCanAsk");
    book.requestPermissionsAsync.mockResolvedValueOnce({ accessPrivileges: "none", status: "denied" });
    await expect(getContactsAccess(true)).resolves.toBe("blocked");
  });
});
