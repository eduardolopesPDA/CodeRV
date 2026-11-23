-- DropForeignKey
ALTER TABLE "ContextEntry" DROP CONSTRAINT "ContextEntry_projectId_fkey";

-- DropForeignKey
ALTER TABLE "ContextEntry" DROP CONSTRAINT "ContextEntry_sourceFindingId_fkey";

-- DropForeignKey
ALTER TABLE "Rule" DROP CONSTRAINT "Rule_projectId_fkey";

-- DropForeignKey
ALTER TABLE "RuleVersion" DROP CONSTRAINT "RuleVersion_ruleId_fkey";

-- DropForeignKey
ALTER TABLE "AnalysisRuleVersion" DROP CONSTRAINT "AnalysisRuleVersion_analysisId_fkey";

-- DropForeignKey
ALTER TABLE "AnalysisRuleVersion" DROP CONSTRAINT "AnalysisRuleVersion_ruleVersionId_fkey";

-- AlterTable
ALTER TABLE "Project" DROP COLUMN "additionalInfo",
DROP COLUMN "architecture",
DROP COLUMN "conventions",
DROP COLUMN "objective",
DROP COLUMN "supportedLanguages",
DROP COLUMN "technologies";

-- DropTable
DROP TABLE "ContextEntry";

-- DropTable
DROP TABLE "Rule";

-- DropTable
DROP TABLE "RuleVersion";

-- DropTable
DROP TABLE "AnalysisRuleVersion";

