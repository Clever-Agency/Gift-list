import { MAX_CONTACT_PHONES_PER_BATCH } from "@gift-list/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearContactMatches, matchContacts } from "@/api/contacts";

const api = vi.hoisted(function mockApi() { return { apiRequest: vi.fn() }; });
vi.mock("@/api/client", function mockClient() { return api; });

const path = "/api/v1/contacts/match";
const version = "1bb45bae-be1b-4533-89a6-6b59bab074bd";
const scanId = "40057ffe-a416-4f61-8b2f-9f48de4b70de";
const users = [{ displayName: "Лена", nick: "lena", relationship: "NONE" }];

beforeEach(function prepareApi() {
  api.apiRequest.mockReset();
});

describe("Адресная книга", function contacts() {
  it("отправляет больше 1500 уникальных номеров по частям и возвращает результат commit", async function upload() {
    api.apiRequest
      .mockResolvedValueOnce({ ok: true, data: { version } })
      .mockResolvedValueOnce({ ok: true, data: { scanId } })
      .mockResolvedValueOnce({ ok: true, data: { accepted: true } })
      .mockResolvedValueOnce({ ok: true, data: { accepted: true } })
      .mockResolvedValueOnce({ ok: true, data: { users } });
    const phones = Array.from({ length: MAX_CONTACT_PHONES_PER_BATCH + 1 }, function phone(_, index) {
      return "+1202555" + String(1000 + index);
    });

    expect(await matchContacts([...phones, phones[0]])).toEqual({ ok: true, data: { users } });
    expect(api.apiRequest.mock.calls).toEqual([
      [path, { shouldContinue: expect.any(Function) }],
      [path, { method: "POST", shouldContinue: expect.any(Function), body: { operation: "start", version, batchCount: 2 } }],
      [path, { method: "POST", shouldContinue: expect.any(Function), body: {
        operation: "batch", scanId, batchIndex: 0, phones: phones.slice(0, MAX_CONTACT_PHONES_PER_BATCH),
      } }],
      [path, { method: "POST", shouldContinue: expect.any(Function), body: {
        operation: "batch", scanId, batchIndex: 1, phones: phones.slice(MAX_CONTACT_PHONES_PER_BATCH),
      } }],
      [path, { method: "POST", shouldContinue: expect.any(Function), body: { operation: "commit", scanId } }],
    ]);
  });

  it("при ошибке пакета не отправляет commit", async function stopAfterFailure() {
    const failure = { ok: false, network: true };
    api.apiRequest
      .mockResolvedValueOnce({ ok: true, data: { version: null } })
      .mockResolvedValueOnce({ ok: true, data: { scanId } })
      .mockResolvedValueOnce(failure);

    expect(await matchContacts(["+12025550101"])).toEqual(failure);
    expect(api.apiRequest).toHaveBeenCalledTimes(3);
  });

  it("отзыв во время запроса версии останавливает POST старой сверки", async function stopBeforeStart() {
    const versionRequest = Promise.withResolvers<{ ok: boolean; data: { version: string } }>();
    api.apiRequest
      .mockReturnValueOnce(versionRequest.promise)
      .mockResolvedValueOnce({ ok: true, data: { version: null } })
      .mockResolvedValueOnce({ ok: true, data: { users: [] } });
    const finding = matchContacts(["+12025550101"]);
    expect(await clearContactMatches()).toEqual({ ok: true, data: { users: [] } });
    versionRequest.resolve({ ok: true, data: { version } });
    expect(await finding).toEqual({ ok: false, invalid: true });
    expect(api.apiRequest).toHaveBeenCalledTimes(3);
    expect(api.apiRequest).toHaveBeenLastCalledWith(path, {
      method: "DELETE",
      body: { version: null },
      shouldContinue: expect.any(Function),
    });
  });

  it("при конфликте DELETE читает новую версию и повторяет запрос ровно один раз", async function retryClear() {
    const conflict = { ok: false, code: "CONFLICT", message: "Contact scan is out of date" };
    api.apiRequest
      .mockResolvedValueOnce({ ok: true, data: { version } })
      .mockResolvedValueOnce(conflict)
      .mockResolvedValueOnce({ ok: true, data: { version: scanId } })
      .mockResolvedValueOnce(conflict);

    expect(await clearContactMatches()).toEqual(conflict);
    expect(api.apiRequest.mock.calls).toEqual([
      [path, { shouldContinue: expect.any(Function) }],
      [path, { method: "DELETE", body: { version }, shouldContinue: expect.any(Function) }],
      [path, { shouldContinue: expect.any(Function) }],
      [path, { method: "DELETE", body: { version: scanId }, shouldContinue: expect.any(Function) }],
    ]);
  });

  it("смена авторизации отменяет повтор DELETE", async function stopClearRetry() {
    let authorized = true;
    function isAuthorized() { return authorized; }
    const deletion = Promise.withResolvers<{ ok: boolean; code: string }>();
    const deleting = Promise.withResolvers<void>();
    api.apiRequest
      .mockResolvedValueOnce({ ok: true, data: { version } })
      .mockImplementationOnce(function pendingDelete() {
        deleting.resolve();
        return deletion.promise;
      });

    const clearing = clearContactMatches(isAuthorized);
    await deleting.promise;
    authorized = false;
    deletion.resolve({ ok: false, code: "CONFLICT" });
    expect(await clearing).toEqual({ ok: false, invalid: true });
    expect(api.apiRequest).toHaveBeenCalledTimes(2);
  });

  it("после сетевой ошибки повторяет тот же commit без повторной отправки телефонов", async function retryCommit() {
    api.apiRequest
      .mockResolvedValueOnce({ ok: true, data: { version } })
      .mockResolvedValueOnce({ ok: true, data: { scanId } })
      .mockResolvedValueOnce({ ok: true, data: { accepted: true } })
      .mockResolvedValueOnce({ ok: false, network: true })
      .mockResolvedValueOnce({ ok: true, data: { users } });

    expect(await matchContacts(["+12025550101"])).toEqual({ ok: true, data: { users } });
    expect(api.apiRequest).toHaveBeenCalledTimes(5);
    for (const index of [4, 5]) {
      expect(api.apiRequest).toHaveBeenNthCalledWith(index, path, {
        method: "POST",
        body: { operation: "commit", scanId },
        shouldContinue: expect.any(Function),
      });
    }
  });
});
