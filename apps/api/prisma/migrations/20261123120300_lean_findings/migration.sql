-- Achados ficam enxutos: severidade, categoria, linha, descrição e sugestão.
-- A linha dos achados existentes é extraída do texto de "location"
-- (ex.: "linha 3, coluna 24" -> 3); quando não houver número, fica NULL.

-- AddColumn
ALTER TABLE "Finding" ADD COLUMN "line" INTEGER;

-- Backfill
UPDATE "Finding"
SET "line" = substring(lower("location") from '(?:linha|line)s?\s*(\d+)')::INTEGER;

-- AlterTable
ALTER TABLE "Finding" DROP COLUMN "classification",
DROP COLUMN "confidence",
DROP COLUMN "evidence",
DROP COLUMN "location";
