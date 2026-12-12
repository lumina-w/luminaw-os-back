-- DropIndex
DROP INDEX "Post_slug_key";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "locale" TEXT NOT NULL DEFAULT 'es';

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "coverHasText" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "coverTranslated" TEXT,
ADD COLUMN     "lang" TEXT NOT NULL DEFAULT 'es',
ADD COLUMN     "translationOfId" TEXT;

-- CreateIndex
CREATE INDEX "Post_translationOfId_idx" ON "Post"("translationOfId");

-- CreateIndex
CREATE UNIQUE INDEX "Post_lang_slug_key" ON "Post"("lang", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Post_translationOfId_lang_key" ON "Post"("translationOfId", "lang");

-- AddForeignKey
ALTER TABLE "Post" ADD CONSTRAINT "Post_translationOfId_fkey" FOREIGN KEY ("translationOfId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;

