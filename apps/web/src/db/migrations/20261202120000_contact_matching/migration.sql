ALTER TABLE "User"
  ADD COLUMN "phoneE164" TEXT,
  ADD COLUMN "phoneHmac" TEXT,
  ADD CONSTRAINT "User_phone_pair_check" CHECK (
    ("phoneE164" IS NULL AND "phoneHmac" IS NULL) OR
    ("phoneE164" IS NOT NULL AND "phoneHmac" IS NOT NULL
      AND "phoneE164" ~ '^\+[1-9][0-9]{1,14}$' AND "phoneHmac" ~ '^[0-9a-f]{64}$')
  );

CREATE UNIQUE INDEX "User_phoneE164_key" ON "User"("phoneE164");
CREATE UNIQUE INDEX "User_phoneHmac_key" ON "User"("phoneHmac");

CREATE TABLE "ContactMatch" (
  "scannerId" TEXT NOT NULL,
  "foundUserId" TEXT NOT NULL,
  CONSTRAINT "ContactMatch_pkey" PRIMARY KEY ("scannerId", "foundUserId"),
  CONSTRAINT "ContactMatch_distinct_users_check" CHECK ("scannerId" <> "foundUserId"),
  CONSTRAINT "ContactMatch_scannerId_fkey" FOREIGN KEY ("scannerId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactMatch_foundUserId_fkey" FOREIGN KEY ("foundUserId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ContactMatch_foundUserId_idx" ON "ContactMatch"("foundUserId");

CREATE TABLE "ContactSync" (
  "scannerId" TEXT NOT NULL,
  "version" UUID NOT NULL,
  "lastCommittedId" UUID,
  "batchCount" INTEGER,
  "nextBatch" INTEGER NOT NULL DEFAULT 0,
  "expiresAt" TIMESTAMPTZ(3),
  CONSTRAINT "ContactSync_pkey" PRIMARY KEY ("scannerId"),
  CONSTRAINT "ContactSync_batch_progress_check" CHECK (
    ("batchCount" IS NULL AND "nextBatch" = 0 AND "expiresAt" IS NULL)
    OR ("batchCount" IS NOT NULL AND "batchCount" >= "nextBatch" AND "nextBatch" >= 0
      AND "expiresAt" IS NOT NULL)
  ),
  CONSTRAINT "ContactSync_scannerId_fkey" FOREIGN KEY ("scannerId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ContactSync_expiresAt_idx" ON "ContactSync"("expiresAt");

CREATE TABLE "ContactSyncCandidate" (
  "scannerId" TEXT NOT NULL,
  "foundUserId" TEXT NOT NULL,
  CONSTRAINT "ContactSyncCandidate_pkey" PRIMARY KEY ("scannerId", "foundUserId"),
  CONSTRAINT "ContactSyncCandidate_distinct_users_check" CHECK ("scannerId" <> "foundUserId"),
  CONSTRAINT "ContactSyncCandidate_scannerId_fkey" FOREIGN KEY ("scannerId") REFERENCES "ContactSync"("scannerId")
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "ContactSyncCandidate_foundUserId_fkey" FOREIGN KEY ("foundUserId") REFERENCES "User"("id")
    ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "ContactSyncCandidate_foundUserId_idx" ON "ContactSyncCandidate"("foundUserId");

-- Контактная сверка держит разделяемую блокировку до конца записи пакета или
-- публикации. В обе стороны отзываем совпадения одной транзакцией с Block.
CREATE FUNCTION revoke_contact_matches_on_block() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtextextended('contact-matching:phone-directory', 0));
  DELETE FROM "ContactSyncCandidate"
  WHERE ("scannerId", "foundUserId") IN ((NEW."blockerId", NEW."blockedId"), (NEW."blockedId", NEW."blockerId"));
  DELETE FROM "ContactMatch"
  WHERE ("scannerId", "foundUserId") IN ((NEW."blockerId", NEW."blockedId"), (NEW."blockedId", NEW."blockerId"));
  RETURN NEW;
END;
$$;

CREATE TRIGGER "Block_revoke_contact_matches"
BEFORE INSERT ON "Block"
FOR EACH ROW EXECUTE FUNCTION revoke_contact_matches_on_block();
