-- CreateTable
CREATE TABLE "guest_usage" (
    "id" SERIAL NOT NULL,
    "guestId" TEXT NOT NULL,
    "leadsUsed" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "guest_usage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "guest_usage_guestId_key" ON "guest_usage"("guestId");