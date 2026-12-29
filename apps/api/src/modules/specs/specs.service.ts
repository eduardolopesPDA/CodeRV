import type { Finding } from "@prisma/client";
import { prisma } from "../../infra/prisma/client";
import { buildSpec, oneLine, type SpecNextStep, type SpecSelection, type SpecShortening } from "./build-spec";

// Teto por revisão: sem isso, um usuário só encheria o banco repetindo o POST.
export const MAX_SPECS_PER_ANALYSIS = 20;
export const SPEC_TITLE_MAX_CHARS = 100;

export class InvalidSpecItemsError extends Error {}
export class SpecLimitError extends Error {}

// Confere a seleção contra o que a revisão tem: repetidos contam uma vez; item que não existe ali,
// ou seleção vazia, é recusado.
function resolveSelection(
  selection: SpecSelection,
  analysis: { findings: Pick<Finding, "id">[]; shortenings: unknown[] | null; nextSteps: unknown[] | null }
): SpecSelection {
  const resolved = {
    findingIds: [...new Set(selection.findingIds)],
    shortenings: [...new Set(selection.shortenings)],
    nextSteps: [...new Set(selection.nextSteps)],
  };
  const findingIds = new Set(analysis.findings.map((finding) => finding.id));
  const exists =
    resolved.findingIds.every((id) => findingIds.has(id)) &&
    resolved.shortenings.every((index) => index < (analysis.shortenings?.length ?? 0)) &&
    resolved.nextSteps.every((index) => index < (analysis.nextSteps?.length ?? 0));
  const total = resolved.findingIds.length + resolved.shortenings.length + resolved.nextSteps.length;
  if (!exists || total === 0) throw new InvalidSpecItemsError();
  return resolved;
}

// Devolve null para revisão inexistente ou de outro usuário (a rota responde 404 nos dois casos).
export async function createSpec(analysisId: string, userId: string, selection: SpecSelection, title?: string) {
  return prisma.$transaction(async (tx) => {
    const analysis = await tx.analysis.findFirst({
      where: { id: analysisId, project: { userId } },
      include: { findings: true, project: { select: { name: true, description: true } } },
    });
    if (!analysis) return null;

    const data = {
      ...analysis,
      shortenings: analysis.shortenings as SpecShortening[] | null,
      nextSteps: analysis.nextSteps as SpecNextStep[] | null,
    };
    const spec = buildSpec({
      analysis: data,
      project: analysis.project,
      selection: resolveSelection(selection, data),
      title,
    });

    // Trava a linha da revisão até o fim da transação: sem isso, gravações simultâneas passavam do teto.
    await tx.$queryRaw`SELECT id FROM "Analysis" WHERE id = ${analysisId} FOR UPDATE`;
    if ((await tx.spec.count({ where: { analysisId } })) >= MAX_SPECS_PER_ANALYSIS) throw new SpecLimitError();

    return tx.spec.create({ data: { analysisId, ...spec } });
  });
}

// Toda consulta abaixo filtra pelo dono na própria query.
const ownedBy = (userId: string) => ({ analysis: { project: { userId } } });

export async function listAnalysisSpecs(analysisId: string, userId: string) {
  const analysis = await prisma.analysis.findFirst({
    where: { id: analysisId, project: { userId } },
    select: { specs: { orderBy: { createdAt: "desc" } } },
  });
  return analysis?.specs ?? null;
}

// Resumo para a aba do projeto: sem o texto, e com a data da revisão de origem.
export async function listProjectSpecs(projectId: string) {
  const specs = await prisma.spec.findMany({
    where: { analysis: { projectId } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      analysisId: true,
      title: true,
      itemCount: true,
      createdAt: true,
      analysis: { select: { createdAt: true } },
    },
  });
  return specs.map(({ analysis, ...spec }) => ({ ...spec, analysisCreatedAt: analysis.createdAt }));
}

export async function getUserSpec(specId: string, userId: string) {
  return prisma.spec.findFirst({ where: { id: specId, ...ownedBy(userId) } });
}

// Troca o título também no cabeçalho do texto, para a cópia e o download saírem com o nome novo.
// O resto do texto continua a foto da geração. Devolve null para spec inexistente ou alheia.
export async function renameUserSpec(specId: string, userId: string, newTitle: string) {
  const spec = await getUserSpec(specId, userId);
  if (!spec) return null;

  const title = oneLine(newTitle);
  const oldHeading = `# Spec: ${spec.title}`;
  const content = spec.content.startsWith(oldHeading)
    ? `# Spec: ${title}${spec.content.slice(oldHeading.length)}`
    : spec.content;
  return prisma.spec.update({ where: { id: spec.id }, data: { title, content } });
}

export async function deleteUserSpec(specId: string, userId: string): Promise<boolean> {
  const { count } = await prisma.spec.deleteMany({ where: { id: specId, ...ownedBy(userId) } });
  return count > 0;
}
