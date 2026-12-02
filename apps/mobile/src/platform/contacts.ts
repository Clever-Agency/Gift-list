export type ContactsAccess = "all" | "limited" | "blocked" | "deniedCanAsk" | "ask";

export function contactsAvailable(): boolean {
  return false;
}

export async function getContactsAccess(_request = false): Promise<ContactsAccess> {
  return "blocked";
}

export async function readContactPhones(): Promise<string[]> {
  return [];
}

export async function openContactSettings(): Promise<void> {}
