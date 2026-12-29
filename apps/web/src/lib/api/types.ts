export type Depth = "RAPIDA" | "PADRAO" | "DETALHADA";
export type Severity = "BAIXA" | "MEDIA" | "ALTA";
export type FindingSource = "STATIC_ANALYSIS" | "AI";
export type AnalysisCategory =
  "bugs" | "seguranca" | "performance" | "legibilidade" | "boas_praticas";

export const ANALYSIS_CATEGORIES: AnalysisCategory[] = [
  "bugs",
  "seguranca",
  "performance",
  "legibilidade",
  "boas_praticas",
];

export const DEPTHS: Depth[] = ["RAPIDA", "PADRAO", "DETALHADA"];

export interface AuthUser {
  id: string;
  email: string;
  name: string;
}

export interface Project {
  id: string;
  name: string;
  description: string | null;
  /** Contexto enviado à IA em toda análise do projeto. */
  context: string | null;
  createdAt: string;
}

export type ProjectPatch = Partial<
  Pick<Project, "name" | "description" | "context">
>;

/** Arquivo-chave do projeto (README, package.json...), enviado à IA com o contexto. */
export interface ProjectFile {
  id: string;
  path: string;
  content: string;
  createdAt: string;
}

export interface ProjectInput {
  name: string;
  description?: string;
}

export interface Finding {
  id: string;
  analysisId: string;
  category: string;
  severity: Severity;
  line: number | null;
  description: string;
  suggestion: string | null;
  source: FindingSource;
  metadata: {
    ruleId?: string;
    snippet?: string | null;
    lineCorrected?: boolean;
    /** A IA conferiu no histórico do projeto que o problema já apareceu antes. */
    recurring?: boolean;
  } | null;
}

export interface AiUsage {
  model: string;
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheWriteTokens: number;
  // null quando o modelo não tem preço cadastrado na API.
  costUsd: number | null;
  // Ausentes em análises feitas antes do loop de ferramentas.
  rounds?: number;
  toolCalls?: Record<string, number>;
}

export interface Analysis {
  id: string;
  projectId: string;
  code: string;
  language: string;
  depth: Depth;
  categories: string[];
  // Nulos em análises feitas antes desse registro existir.
  durationMs: number | null;
  aiUsage: AiUsage | null;
  /** null = encurtações não pedidas (ou análise antiga); [] = pedidas, nenhuma sugerida. */
  shortenings?: Shortening[] | null;
  /** null = próximos passos não pedidos (ou análise antiga); [] = pedidos, nenhum sugerido. */
  nextSteps?: NextStep[] | null;
  findings: Finding[];
  categoriesWithNoFindings: string[];
  createdAt: string;
}

export interface AnalysisSummary {
  id: string;
  language: string;
  depth: Depth;
  createdAt: string;
  durationMs: number | null;
  aiUsage: AiUsage | null;
  severityCounts: Record<Severity, number>;
  specCount: number;
}

/** Itens marcados para a spec; encurtações e próximos passos vão pela posição na lista salva. */
export interface SpecSelection {
  findingIds: string[];
  shortenings: number[];
  nextSteps: number[];
}

export interface CreateSpecInput extends SpecSelection {
  /** Opcional: sem ele, a API usa um título automático. */
  title?: string;
}

export interface Spec {
  id: string;
  analysisId: string;
  title: string;
  /** Markdown pronto, gravado na hora da geração. */
  content: string;
  itemCount: number;
  createdAt: string;
}

/** Item da aba "Specs": sem o texto, com a data da revisão de origem. */
export interface ProjectSpec {
  id: string;
  analysisId: string;
  title: string;
  itemCount: number;
  createdAt: string;
  analysisCreatedAt: string;
}

export interface CreateAnalysisInput {
  code: string;
  language: string;
  depth: Depth;
  categories: AnalysisCategory[];
  shortenings: boolean;
  nextSteps: boolean;
}

export type NextStepKind = "melhoria" | "funcionalidade";
export type NextStepEffort = "pequeno" | "medio" | "grande";

/** Sugestão para depois dos achados; a lista vem em ordem de prioridade. */
export interface NextStep {
  kind: NextStepKind;
  title: string;
  rationale: string;
  effort: NextStepEffort;
}

/** Trecho que pode ficar mais curto; o servidor já conferiu que existe e que fica menor. */
export interface Shortening {
  title: string;
  explanation: string;
  before: string;
  after: string;
  lineStart: number;
  lineEnd: number;
}
