-- CreateEnum
CREATE TYPE "FarmerApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "FarmerProfile"
ADD COLUMN "status" "FarmerApprovalStatus" NOT NULL DEFAULT 'PENDING',
ADD COLUMN "rejectionReason" TEXT;

-- Backfill existing verified profiles as APPROVED
UPDATE "FarmerProfile" SET "status" = 'APPROVED' WHERE "isVerified" = true;

-- CreateIndex
CREATE INDEX "FarmerProfile_status_idx" ON "FarmerProfile"("status");
