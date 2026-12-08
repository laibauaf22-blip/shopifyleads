-- CreateTable
CREATE TABLE IF NOT EXISTS "allowed_emails" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "addedBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "allowed_emails_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "allowed_emails_email_key" ON "allowed_emails"("email");

-- Seed: the accounts that were previously hardcoded in config.js
INSERT INTO "allowed_emails" ("email", "addedBy") VALUES
    ('laiba@sanomads.us', 'system-seed'),
    ('daniyal@sanomads.com', 'system-seed'),
    ('abdullahimran@sanomads.us', 'system-seed'),
    ('abdulhaseeb@sanomads.us', 'system-seed'),
    ('zeeshan@sanomads.us', 'system-seed'),
    ('harry@sanomads.us', 'system-seed'),
    ('muhammaddaoudqadir@gmail.com', 'system-seed')
ON CONFLICT ("email") DO NOTHING;