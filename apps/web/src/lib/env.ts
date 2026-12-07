import { PRODUCT_NAME } from "@gift-list/contracts";
import { z } from "zod";

function normalizeBrandName(value: unknown): unknown {
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/**
 * Display name (AD-24): `BRAND_NAME` is a deliberate override, and a blank or
 * missing value falls back to the one constant in `packages/contracts`.
 */
const brandNameSchema = z.preprocess(
  normalizeBrandName,
  z.string().min(1).default(PRODUCT_NAME),
);

function blankToUndefined(value: unknown): unknown {
  if (value == null) return undefined;
  if (typeof value !== "string") return value;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

const optionalEnvString = z.preprocess(blankToUndefined, z.string().min(1).optional());

/** A positive integer; a blank or missing value falls back to `fallback`. */
function positiveIntEnv(fallback: number) {
  return z.preprocess(blankToUndefined, z.coerce.number().int().min(1).default(fallback));
}

/** Production defaults for the shared auth rate limit: five attempts per hour. */
export const DEFAULT_AUTH_RATE_LIMIT = { max: 5, windowSeconds: 60 * 60 } as const;

/** An address, or a display name plus an address (`Имя <addr>`). */
function isEmailFrom(value: string): boolean {
  const named = /^(.*)<([^<>]+)>\s*$/.exec(value);
  const address = (named?.[2] ?? value).trim();
  return z.email().safeParse(address).success && (named == null || (named[1] ?? "").trim().length > 0);
}

const emailFromSchema = z.string().trim().min(1).refine(
  isEmailFrom,
  "EMAIL_FROM must be an address or Name <address>",
);

// Только для разработки: Expo Go и dev client. Список через запятую; пусто или не задано — [].
function parseTrustedOrigins(value: unknown): unknown {
  if (value === undefined) return [];
  if (typeof value !== "string") return value;
  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}

const devTrustedOriginsSchema = z.preprocess(
  parseTrustedOrigins,
  z.array(z.string()),
);

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url(),
  BRAND_NAME: brandNameSchema,
  // Optional so sign-in still works before the operator sets Resend.
  // A blank value is treated as unset; a present but invalid address still fails.
  RESEND_API_KEY: optionalEnvString,
  EMAIL_FROM: z.preprocess(blankToUndefined, emailFromSchema.optional()),
  APPLE_TEAM_ID: optionalEnvString,
  ANDROID_SHA256_CERT_FINGERPRINTS: optionalEnvString,
  AUTH_DEV_TRUSTED_ORIGINS: devTrustedOriginsSchema,
  // Registration, sign-in (by IP and by e-mail) and password reset share one pair.
  AUTH_RATE_LIMIT_MAX: positiveIntEnv(DEFAULT_AUTH_RATE_LIMIT.max),
  AUTH_RATE_LIMIT_WINDOW_SECONDS: positiveIntEnv(DEFAULT_AUTH_RATE_LIMIT.windowSeconds),
  // Story 2.6 / AD-16: the external scheduler calls `api/cron/*` with this secret.
  // Required so a deploy without it fails closed instead of accepting an empty bearer.
  CRON_SECRET: z.string().min(32),
  CONTACT_MATCH_PEPPER: optionalEnvString,
});

export type Env = z.infer<typeof envSchema>;

const authRateLimitSchema = envSchema.pick({
  AUTH_RATE_LIMIT_MAX: true,
  AUTH_RATE_LIMIT_WINDOW_SECONDS: true,
});

/**
 * `BETTER_AUTH_URL` is required everywhere except Vercel Preview. Ordinary
 * branch deploys have no stable domain, so they may omit it and inherit the
 * deployment host from Vercel (`VERCEL_BRANCH_URL`, then `VERCEL_URL`); those
 * hosts carry no protocol, hence the `https://` prefix. An explicit value
 * always wins (staging sets one), and production never falls back to
 * `*.vercel.app` — a missing or blank value there still fails validation.
 */
function resolveBetterAuthUrl(env: NodeJS.ProcessEnv): unknown {
  const explicit = blankToUndefined(env.BETTER_AUTH_URL);
  if (explicit !== undefined) return explicit;
  if (env.VERCEL_ENV !== "preview") return env.BETTER_AUTH_URL;
  const host = blankToUndefined(env.VERCEL_BRANCH_URL) ?? blankToUndefined(env.VERCEL_URL);
  return host === undefined ? undefined : `https://${host}`;
}

let cached: Env | undefined;

/** Typed, lazily validated server env (lazy so `next build` works without secrets). */
export function getEnv(): Env {
  cached ??= envSchema.parse({
    ...process.env,
    BETTER_AUTH_URL: resolveBetterAuthUrl(process.env),
  });
  return cached;
}

/**
 * Shared auth rate limit. Reads only these two variables, so callers outside
 * startup validation do not need the rest of env (same idea as `getBrandName`).
 * Not cached: a changed env applies on the next attempt.
 */
export function getAuthRateLimit(): { max: number; windowSeconds: number } {
  const env = authRateLimitSchema.parse({
    AUTH_RATE_LIMIT_MAX: process.env.AUTH_RATE_LIMIT_MAX,
    AUTH_RATE_LIMIT_WINDOW_SECONDS: process.env.AUTH_RATE_LIMIT_WINDOW_SECONDS,
  });
  return { max: env.AUTH_RATE_LIMIT_MAX, windowSeconds: env.AUTH_RATE_LIMIT_WINDOW_SECONDS };
}

/** Display name (AD-24). Blank and missing values use the schema default. Does not read secrets. */
export function getBrandName(): string {
  return envSchema.pick({ BRAND_NAME: true }).parse({
    BRAND_NAME: process.env.BRAND_NAME,
  }).BRAND_NAME;
}
