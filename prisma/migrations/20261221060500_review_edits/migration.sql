-- Customers can edit their review; editedAt marks it.
ALTER TABLE "Review" ADD COLUMN "editedAt" TIMESTAMP(3);
CREATE INDEX "Review_hidden_createdAt_idx" ON "Review"("hidden", "createdAt");
