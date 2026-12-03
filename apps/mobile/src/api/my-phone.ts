import { myPhoneSchema, type MyPhone } from "@gift-list/contracts";
import { apiRequest } from "@/api/client";
import type { ContactResult } from "@/api/contacts";

export async function fetchMyPhone(): Promise<ContactResult<MyPhone>> {
  const result = await apiRequest<unknown>("/api/v1/me/phone");
  if (!result.ok) return result;
  const parsed = myPhoneSchema.safeParse(result.data);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, invalid: true };
}

export async function updateMyPhone(phoneE164: string | null): Promise<ContactResult<MyPhone>> {
  const result = await apiRequest<unknown>("/api/v1/me/phone", { method: "PATCH", body: { phoneE164 } });
  if (!result.ok) return result;
  const parsed = myPhoneSchema.safeParse(result.data);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, invalid: true };
}
