export type Depth = "RAPIDA" | "PADRAO" | "DETALHADA";
export type Severity = "BAIXA" | "MEDIA" | "ALTA";
export type FindingSource = "STATIC_ANALYSIS" | "AI";
export type FindingClassification = "tecnico" | "estilo" | "sugestao";
export type AnalysisCategory =
  | "bugs"
  | "seguranca"
  | "performance"
  | "legibilidade"
  | "boas_praticas";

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
  createdAt: string;
}

export type ProjectPatch = Partial<Pick<Project, "name" | "description">>;

export interface ProjectInput {
  name: string;
  description?: string;
}

export interface Finding {
  id: string;
  analysisId: string;
  category: string;
  classification: FindingClassification;
  location: string;
  description: string;
  evidence: string;
  severity: Severity;
  confidence: number;
  suggestion: string | null;
  source: FindingSource;
  metadata: { ruleId?: string } | null;
}

export interface Analysis {
  id: string;
  projectId: string;
  code: string;
  language: string;
  depth: Depth;
  categories: string[];
  findings: Finding[];
  categoriesWithNoFindings: string[];
  createdAt: string;
}

export interface CreateAnalysisInput {
  code: string;
  language: string;
  depth: Depth;
  categories: AnalysisCategory[];
}
