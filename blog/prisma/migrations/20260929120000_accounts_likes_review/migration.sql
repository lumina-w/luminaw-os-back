-- Cuentas con contraseña, likes, revisión de posts y notificaciones con texto.
-- Va después de 20260927180000_platform_readiness y deshace lo que esa
-- migración agregó (moderación de comentarios y RateLimit), que ya no usa el
-- código.

-- Datos previos al cambio de schema:
-- Los comentarios que la moderación anterior dejó sin publicar nunca fueron
-- visibles; sin la columna status pasarían a mostrarse, así que se borran.
DELETE FROM "Comment" WHERE "status" <> 'published';

-- DropIndex
DROP INDEX "Comment_status_idx";

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "headline" TEXT,
ADD COLUMN     "lockedUntil" TIMESTAMP(3),
ADD COLUMN     "passwordHash" TEXT;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "reviewNote" TEXT,
ADD COLUMN     "reviewedAt" TIMESTAMP(3),
ADD COLUMN     "submittedAt" TIMESTAMP(3),
ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
ALTER COLUMN "cover" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Comment" DROP COLUMN "moderatedAt",
DROP COLUMN "moderationReason",
DROP COLUMN "status";

-- AlterTable
ALTER TABLE "Notification" ADD COLUMN     "link" TEXT,
ADD COLUMN     "message" TEXT;

-- DropTable
DROP TABLE "RateLimit";

-- CreateTable
CREATE TABLE "Like" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "postId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Like_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Like_postId_idx" ON "Like"("postId");

-- CreateIndex
CREATE UNIQUE INDEX "Like_userId_postId_key" ON "Like"("userId", "postId");

-- AddForeignKey
ALTER TABLE "Like" ADD CONSTRAINT "Like_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Like" ADD CONSTRAINT "Like_postId_fkey" FOREIGN KEY ("postId") REFERENCES "Post"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Datos posteriores:
-- Sin portada se usa el arte geométrico del diseño. Se quitan las portadas
-- vacías y los banners que el seed anterior asignaba a los posts de Astro.
UPDATE "Post" SET "cover" = NULL
  WHERE "cover" = ''
     OR "cover" IN (
       '/images/banners/welcome.webp',
       '/images/banners/terracore.webp',
       '/images/banners/pentest-forgotten-portal.webp'
     );

-- Categorías de las listas anteriores a la nueva (src/lib/categories.ts).
UPDATE "Post" SET "category" = 'producto'
  WHERE "category" IN ('saas', 'agroindustria', 'casos-estudio', 'opinion', 'bienvenida');

-- Invitaciones: el token pasa a guardarse como hash SHA-256 (hex), igual que
-- lo calcula hashToken() en src/lib/tokens.ts. Hasta esta migración todos los
-- tokens estaban en texto plano, así que los links ya enviados siguen
-- funcionando.
UPDATE "Invitation" SET "token" = encode(sha256(convert_to("token", 'UTF8')), 'hex');
