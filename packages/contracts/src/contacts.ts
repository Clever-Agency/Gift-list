import { z } from "zod";

export const MAX_CONTACT_PHONES_PER_BATCH = 1_500;
export const MAX_CONTACT_BATCHES = 20;

export const phoneE164Schema = z.string().regex(/^\+[1-9][0-9]{1,14}$/);

/** Убирает оформление только у номеров с явным международным префиксом. */
export function normalizeInternationalPhone(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\+[0-9 ().-]+$/.test(trimmed)) return null;
  const phone = trimmed.replace(/[ ().-]/g, "");
  return phoneE164Schema.safeParse(phone).success ? phone : null;
}

export const myPhoneSchema = z.strictObject({ phoneE164: phoneE164Schema.nullable() });
export type MyPhone = z.infer<typeof myPhoneSchema>;

const contactVersionSchema = z.uuid();

export const contactMatchVersionSchema = z.strictObject({ version: contactVersionSchema.nullable() });
export const contactMatchStartedSchema = z.strictObject({ scanId: contactVersionSchema });
export const contactMatchBatchAcceptedSchema = z.strictObject({ accepted: z.literal(true) });

export const contactMatchBodySchema = z.discriminatedUnion("operation", [
  z.strictObject({
    operation: z.literal("start"),
    version: contactVersionSchema.nullable(),
    batchCount: z.number().int().min(0).max(MAX_CONTACT_BATCHES),
  }),
  z.strictObject({
    operation: z.literal("batch"),
    scanId: contactVersionSchema,
    batchIndex: z.number().int().min(0).max(MAX_CONTACT_BATCHES - 1),
    phones: z.array(phoneE164Schema).min(1).max(MAX_CONTACT_PHONES_PER_BATCH),
  }),
  z.strictObject({
    operation: z.literal("commit"),
    scanId: contactVersionSchema,
  }),
]);

export type ContactMatchBody = z.infer<typeof contactMatchBodySchema>;
export type ContactMatchVersion = z.infer<typeof contactMatchVersionSchema>;
export type ContactMatchStarted = z.infer<typeof contactMatchStartedSchema>;
export type ContactMatchBatchAccepted = z.infer<typeof contactMatchBatchAcceptedSchema>;
