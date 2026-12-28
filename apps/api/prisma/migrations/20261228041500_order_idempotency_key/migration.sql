-- AlterTable
ALTER TABLE "Order" ADD COLUMN "idempotencyKey" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Order_consumerId_idempotencyKey_key" ON "Order"("consumerId", "idempotencyKey");
