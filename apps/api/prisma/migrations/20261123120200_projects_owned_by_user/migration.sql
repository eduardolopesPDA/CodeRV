-- Projetos deixam de pertencer a um time e passam a pertencer direto a um
-- usuário. Cada projeto existente é atribuído ao OWNER do time em que estava.

-- AddColumn (nullable até preencher)
ALTER TABLE "Project" ADD COLUMN "userId" TEXT;

-- Backfill
UPDATE "Project" p
SET "userId" = m."userId"
FROM "TeamMember" m
WHERE m."teamId" = p."teamId" AND m."role" = 'OWNER';

ALTER TABLE "Project" ALTER COLUMN "userId" SET NOT NULL;

-- DropForeignKey
ALTER TABLE "TeamMember" DROP CONSTRAINT "TeamMember_userId_fkey";

-- DropForeignKey
ALTER TABLE "TeamMember" DROP CONSTRAINT "TeamMember_teamId_fkey";

-- DropForeignKey
ALTER TABLE "Project" DROP CONSTRAINT "Project_teamId_fkey";

-- AlterTable
ALTER TABLE "Project" DROP COLUMN "teamId";

-- DropTable
DROP TABLE "Team";

-- DropTable
DROP TABLE "TeamMember";

-- DropEnum
DROP TYPE "Role";

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
