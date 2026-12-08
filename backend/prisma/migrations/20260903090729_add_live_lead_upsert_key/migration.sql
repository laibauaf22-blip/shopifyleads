/*
  Warnings:

  - A unique constraint covering the columns `[jobId,websiteDomain]` on the table `leads` will be added. If there are existing duplicate values, this will fail.

*/
-- AlterTable
ALTER TABLE "leads" ADD COLUMN     "websiteDomain" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "leads_jobId_websiteDomain_key" ON "leads"("jobId", "websiteDomain");
