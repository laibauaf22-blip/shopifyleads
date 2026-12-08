-- CreateTable
CREATE TABLE "system_state" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "warning90kSentAt" TIMESTAMP(3),
    "lastAutoExportAt" TIMESTAMP(3),
    "lastAutoExportCount" INTEGER,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "system_state_pkey" PRIMARY KEY ("id")
);
