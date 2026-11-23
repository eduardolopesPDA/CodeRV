-- DropForeignKey
ALTER TABLE "Clarification" DROP CONSTRAINT "Clarification_findingId_fkey";

-- AlterTable
ALTER TABLE "Finding" DROP COLUMN "isBlocking";

-- DropTable
DROP TABLE "Clarification";

