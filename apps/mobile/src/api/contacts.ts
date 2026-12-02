import {
  MAX_CONTACT_BATCHES,
  MAX_CONTACT_PHONES_PER_BATCH,
  contactMatchBatchAcceptedSchema,
  contactMatchStartedSchema,
  contactMatchVersionSchema,
  myPhoneSchema,
  userSearchDataSchema,
  type ContactMatchBody,
  type ContactMatchVersion,
  type MyPhone,
  type UserSearchData,
} from "@gift-list/contracts";
import { apiRequest, type ClientResult } from "@/api/client";

type ContactResult<T> = ClientResult<T> | { ok: false; invalid: true };

const contactMatchPath = "/api/v1/contacts/match";
const invalidContactResult = { ok: false, invalid: true } as const;
let contactOperation = 0;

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

function postMatch(body: ContactMatchBody, shouldContinue: () => boolean): Promise<ClientResult<unknown>> {
  return apiRequest<unknown>(contactMatchPath, { method: "POST", body, shouldContinue });
}

async function readMatchVersion(shouldContinue: () => boolean): Promise<ContactResult<ContactMatchVersion>> {
  const result = await apiRequest<unknown>(contactMatchPath, { shouldContinue });
  if (!shouldContinue()) return invalidContactResult;
  if (!result.ok) return result;
  const parsed = contactMatchVersionSchema.safeParse(result.data);
  return parsed.success ? { ok: true, data: parsed.data } : invalidContactResult;
}

function parseContactCards(result: ClientResult<unknown>): ContactResult<UserSearchData> {
  if (!result.ok) return result;
  const parsed = userSearchDataSchema.safeParse(result.data);
  return parsed.success ? { ok: true, data: parsed.data } : invalidContactResult;
}

export async function matchContacts(
  phones: string[],
  shouldContinue?: () => boolean,
): Promise<ContactResult<UserSearchData>> {
  if (shouldContinue?.() === false) return invalidContactResult;

  const operation = ++contactOperation;
  const uniquePhones = [...new Set(phones)];
  const batchCount = Math.ceil(uniquePhones.length / MAX_CONTACT_PHONES_PER_BATCH);

  function isCurrent(): boolean {
    return operation === contactOperation && (shouldContinue?.() ?? true);
  }

  if (batchCount > MAX_CONTACT_BATCHES || !isCurrent()) return invalidContactResult;
  const version = await readMatchVersion(isCurrent);
  if (!version.ok) return version;

  const started = await postMatch({ operation: "start", version: version.data.version, batchCount }, isCurrent);
  if (!isCurrent()) return invalidContactResult;
  if (!started.ok) return started;
  const start = contactMatchStartedSchema.safeParse(started.data);
  if (!start.success) return invalidContactResult;

  const { scanId } = start.data;
  for (let batchIndex = 0; batchIndex < batchCount; batchIndex += 1) {
    const offset = batchIndex * MAX_CONTACT_PHONES_PER_BATCH;
    const batch = await postMatch({
      operation: "batch",
      scanId,
      batchIndex,
      phones: uniquePhones.slice(offset, offset + MAX_CONTACT_PHONES_PER_BATCH),
    }, isCurrent);
    if (!isCurrent()) return invalidContactResult;
    if (!batch.ok) return batch;
    if (!contactMatchBatchAcceptedSchema.safeParse(batch.data).success) return invalidContactResult;
  }

  let result = await postMatch({ operation: "commit", scanId }, isCurrent);
  if (isCurrent() && !result.ok && "network" in result) {
    result = await postMatch({ operation: "commit", scanId }, isCurrent);
  }
  return isCurrent() ? parseContactCards(result) : invalidContactResult;
}

export async function clearContactMatches(shouldContinue?: () => boolean): Promise<ContactResult<UserSearchData>> {
  if (shouldContinue?.() === false) return invalidContactResult;
  const operation = ++contactOperation;

  function isCurrent(): boolean {
    return operation === contactOperation && (shouldContinue?.() ?? true);
  }

  async function clearCurrentVersion(): Promise<ContactResult<UserSearchData>> {
    const version = await readMatchVersion(isCurrent);
    if (!version.ok) return version;
    const result = await apiRequest<unknown>(contactMatchPath, {
      method: "DELETE",
      body: version.data,
      shouldContinue: isCurrent,
    });
    return isCurrent() ? parseContactCards(result) : invalidContactResult;
  }

  const result = await clearCurrentVersion();
  if (isCurrent() && !result.ok && "code" in result && result.code === "CONFLICT") {
    return clearCurrentVersion();
  }
  return result;
}
