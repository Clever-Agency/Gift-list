import { getCollectionItem } from "@/actions/collections";
import { notFoundResponse, toResponse } from "@/lib/api-v1";

/**
 * Story 3.6 / D-75 (FR-62): one published idea of one published collection — the
 * page `/collections/:id/items/:itemId` and the source the new-wish form is
 * prefilled from. An unpublished collection, an idea of another collection and
 * an unknown pair are the same `NOT_FOUND` (AD-12), indistinguishable on purpose.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string; itemId: string }> },
) {
  const { id, itemId } = await params;
  return toResponse(await getCollectionItem(request.headers, id, itemId));
}

export const POST = notFoundResponse;
export const PUT = notFoundResponse;
export const PATCH = notFoundResponse;
export const DELETE = notFoundResponse;
