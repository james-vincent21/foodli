-- AlterTable
ALTER TABLE "Order" ALTER COLUMN "currency" SET DEFAULT 'GBP';

-- AlterTable
ALTER TABLE "Settings" ALTER COLUMN "currency" SET DEFAULT 'GBP',
ALTER COLUMN "contactEmail" SET DEFAULT 'support@foodli.uk',
ALTER COLUMN "contactPhone" SET DEFAULT '+44 20 7946 0000';
