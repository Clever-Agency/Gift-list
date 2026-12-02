import { contactMatchBodySchema, contactMatchVersionSchema } from "@gift-list/contracts";
import { notFoundResponse, parseJsonBody, toResponse } from "@/lib/api-v1";
import { contactRateLimitResponse, withContactSession } from "@/lib/contact-api";
import {
  addContactMatchBatch,
  clearContactMatches,
  commitContactMatch,
  readContactMatchVersion,
  startContactMatch,
} from "@/lib/contact-matching";

// Общая квота пакетов ограничивает перебор, даже если пользователь начинает несколько сверок.
const operationLimits = { start: 4, batch: 32, commit: 16 } as const;

export async function GET(request: Request) {
  return withContactSession(request, "match-version", 30, async function readVersion(userId) {
    return toResponse(await readContactMatchVersion(userId));
  });
}

export async function POST(request: Request) {
  return withContactSession(request, "match", null, async function match(userId) {
    const parsed = await parseJsonBody(request, contactMatchBodySchema);
    if (!parsed.ok) return toResponse(parsed);

    const body = parsed.data;
    const limited = await contactRateLimitResponse(userId, `match-${body.operation}`, operationLimits[body.operation]);
    if (limited !== null) return limited;

    switch (body.operation) {
      case "start":
        return toResponse(await startContactMatch(userId, body.version, body.batchCount));
      case "batch":
        return toResponse(await addContactMatchBatch(userId, body.scanId, body.batchIndex, body.phones));
      case "commit":
        return toResponse(await commitContactMatch(userId, body.scanId));
    }
  });
}

export async function DELETE(request: Request) {
  return withContactSession(request, "clear", 30, async function clear(userId) {
    const parsed = await parseJsonBody(request, contactMatchVersionSchema);
    return toResponse(parsed.ok ? await clearContactMatches(userId, parsed.data.version) : parsed);
  });
}

export const PUT = notFoundResponse;
export const PATCH = notFoundResponse;
export const HEAD = notFoundResponse;
