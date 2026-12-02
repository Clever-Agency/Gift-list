import { normalizeInternationalPhone } from "@gift-list/contracts";
import { Contact, ContactField, getPermissionsAsync, requestPermissionsAsync } from "expo-contacts";
import { Linking } from "react-native";
import type { ContactsAccess } from "./contacts";

/** Presence check only. Permission is not requested (Story 1.3). */
export function contactsAvailable(): boolean {
  return typeof Contact.getAllDetails === "function";
}

export async function getContactsAccess(request = false): Promise<ContactsAccess> {
  const permission = request ? await requestPermissionsAsync() : await getPermissionsAsync();
  if (permission.accessPrivileges === "limited") return "limited";
  if (permission.granted && permission.accessPrivileges !== "none") return "all";
  if (permission.status === "undetermined" && !request) return "ask";
  return permission.canAskAgain ? "deniedCanAsk" : "blocked";
}

export async function readContactPhones(): Promise<string[]> {
  const rows = await Contact.getAllDetails([ContactField.PHONES]);
  const phones = new Set<string>();
  for (const row of rows) {
    for (const entry of row.phones ?? []) {
      const phone = normalizeInternationalPhone(entry.number ?? "");
      if (phone !== null) phones.add(phone);
    }
  }
  return [...phones];
}

export async function openContactSettings(): Promise<void> {
  await Linking.openSettings();
}
