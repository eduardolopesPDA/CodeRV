import type { Severity } from "@prisma/client";
import type { AnalysisCategory } from "../categories";

export type { AnalysisCategory };

export interface StaticFinding {
  line: number;
  description: string;
  ruleId: string;
  category: AnalysisCategory;
  severity: Severity;
}

export interface Analyzer {
  language: string;
  analyze(code: string): Promise<StaticFinding[]>;
}
