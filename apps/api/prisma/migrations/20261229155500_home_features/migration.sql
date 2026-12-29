-- AlterTable
ALTER TABLE "Product"
    ADD COLUMN "discountPercent" INTEGER,
    ADD COLUMN "discountEndsAt" TIMESTAMP(3),
    ADD COLUMN "isFeatured" BOOLEAN NOT NULL DEFAULT false;

-- AddCheckConstraint
ALTER TABLE "Product"
    ADD CONSTRAINT "Product_discountPercent_check"
    CHECK ("discountPercent" IS NULL OR ("discountPercent" >= 1 AND "discountPercent" <= 50));

-- CreateIndex
CREATE INDEX "Product_status_isFeatured_idx" ON "Product"("status", "isFeatured");

-- CreateIndex
CREATE INDEX "Product_status_discountEndsAt_idx" ON "Product"("status", "discountEndsAt");
