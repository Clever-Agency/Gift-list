import { myPhoneSchema } from "@gift-list/contracts";
import { notFoundResponse, parseJsonBody, toResponse } from "@/lib/api-v1";
import { withContactSession } from "@/lib/contact-api";
import { readMyPhone, saveMyPhone } from "@/lib/contact-matching";

export async function GET(request: Request) {
  return withContactSession(request, "phone-read", 120, async function read(userId) {
    return toResponse(await readMyPhone(userId));
  });
}

export async function PATCH(request: Request) {
  return withContactSession(request, "phone-save", 10, async function save(userId) {
    const parsed = await parseJsonBody(request, myPhoneSchema);
    return toResponse(parsed.ok ? await saveMyPhone(userId, parsed.data.phoneE164) : parsed);
  });
}

export const POST = notFoundResponse;
export const PUT = notFoundResponse;
export const DELETE = notFoundResponse;
export const HEAD = notFoundResponse;
