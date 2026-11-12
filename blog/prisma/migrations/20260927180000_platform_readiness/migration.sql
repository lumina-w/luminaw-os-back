ALTER TABLE "Comment" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'published';
ALTER TABLE "Comment" ADD COLUMN "moderationReason" TEXT;
ALTER TABLE "Comment" ADD COLUMN "moderatedAt" TIMESTAMP(3);
CREATE INDEX "Comment_status_idx" ON "Comment"("status");

CREATE TABLE "RateLimit" (
  "key" TEXT NOT NULL,
  "count" INTEGER NOT NULL DEFAULT 0,
  "resetAt" TIMESTAMP(3) NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "RateLimit_pkey" PRIMARY KEY ("key")
);
