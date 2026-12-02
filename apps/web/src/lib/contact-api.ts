import "server-only";

import { infrastructureErrorResponse, toResponse } from "@/lib/api-v1";
import { auth } from "@/lib/auth";
import { contactUnauthenticated } from "@/lib/contact-matching";
import { consumeRateLimit } from "@/lib/rate-limit";

type ContactOperation = "phone-read" | "phone-save" | "match" | "match-version" | "clear";
type ContactRateOperation = ContactOperation | "match-start" | "match-batch" | "match-commit";

export async function contactRateLimitResponse(
  userId: string,
  operation: ContactRateOperation,
  max: number,
): Promise<Response | null> {
  const limit = await consumeRateLimit(`contacts:${operation}:${userId}`, {
    max,
    windowSeconds: 60 * 60,
  });
  if (limit.allowed) return null;

  const response = toResponse({ ok: false, code: "RATE_LIMITED", message: "Too many requests" });
  response.headers.set("Retry-After", String(limit.retryAfterSeconds));
  return response;
}

export async function withContactSession(
  request: Request,
  operation: ContactOperation,
  max: number | null,
  handle: (userId: string) => Promise<Response>,
): Promise<Response> {
  try {
    const session = await auth.api.getSession({ headers: request.headers });
    if (!session) return toResponse(contactUnauthenticated);
    const userId = session.user.id;
    const limited = max === null ? null : await contactRateLimitResponse(userId, operation, max);
    if (limited !== null) return limited;
    return await handle(userId);
  } catch {
    // Ошибка драйвера может содержать значения запроса. В журнал идёт только операция.
    console.error("Contact API operation failed", operation);
    return infrastructureErrorResponse();
  }
}
