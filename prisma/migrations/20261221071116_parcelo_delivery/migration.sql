-- CreateEnum
CREATE TYPE "DeliveryProvider" AS ENUM ('OWN', 'PARCELO');

-- CreateEnum
CREATE TYPE "DeliveryStatus" AS ENUM ('BOOKING', 'PENDING', 'ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED', 'CANCELLED', 'FAILED');

-- AlterTable
ALTER TABLE "Address" ADD COLUMN     "postcode" TEXT;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "addressPostcode" TEXT;

-- AlterTable
ALTER TABLE "Settings" ADD COLUMN     "deliveryProvider" "DeliveryProvider" NOT NULL DEFAULT 'OWN',
ADD COLUMN     "parceloBookOn" TEXT NOT NULL DEFAULT 'READY',
ADD COLUMN     "parceloCollectCod" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "parceloParcelType" TEXT NOT NULL DEFAULT 'SMALL',
ADD COLUMN     "parceloWeightGrams" INTEGER NOT NULL DEFAULT 1000;

-- AlterTable
ALTER TABLE "Vendor" ADD COLUMN     "postcode" TEXT;

-- CreateTable
CREATE TABLE "Delivery" (
    "id" TEXT NOT NULL,
    "vendorOrderId" TEXT NOT NULL,
    "provider" "DeliveryProvider" NOT NULL DEFAULT 'PARCELO',
    "attempt" INTEGER NOT NULL DEFAULT 1,
    "externalRef" TEXT NOT NULL,
    "test" BOOLEAN NOT NULL DEFAULT false,
    "status" "DeliveryStatus" NOT NULL DEFAULT 'BOOKING',
    "trackingCode" TEXT,
    "trackingUrl" TEXT,
    "deliveryOtp" TEXT,
    "riderName" TEXT,
    "riderPhone" TEXT,
    "distanceKm" DOUBLE PRECISION,
    "chargePence" INTEGER,
    "codPence" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "cancelReason" TEXT,
    "bookedAt" TIMESTAMP(3),
    "assignedAt" TIMESTAMP(3),
    "pickedUpAt" TIMESTAMP(3),
    "deliveredAt" TIMESTAMP(3),
    "cancelledAt" TIMESTAMP(3),
    "lastSyncedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Delivery_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DeliveryEvent" (
    "id" TEXT NOT NULL,
    "deliveryId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "status" "DeliveryStatus" NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DeliveryEvent_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_externalRef_key" ON "Delivery"("externalRef");

-- CreateIndex
CREATE UNIQUE INDEX "Delivery_trackingCode_key" ON "Delivery"("trackingCode");

-- CreateIndex
CREATE INDEX "Delivery_vendorOrderId_idx" ON "Delivery"("vendorOrderId");

-- CreateIndex
CREATE INDEX "Delivery_status_lastSyncedAt_idx" ON "Delivery"("status", "lastSyncedAt");

-- CreateIndex
CREATE INDEX "DeliveryEvent_deliveryId_createdAt_idx" ON "DeliveryEvent"("deliveryId", "createdAt");

-- AddForeignKey
ALTER TABLE "Delivery" ADD CONSTRAINT "Delivery_vendorOrderId_fkey" FOREIGN KEY ("vendorOrderId") REFERENCES "VendorOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DeliveryEvent" ADD CONSTRAINT "DeliveryEvent_deliveryId_fkey" FOREIGN KEY ("deliveryId") REFERENCES "Delivery"("id") ON DELETE CASCADE ON UPDATE CASCADE;
