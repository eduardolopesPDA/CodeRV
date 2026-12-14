// Categorias de achado: a lista única da API. Rotas, schema da IA, project_history e analisadores
// derivam daqui; uma categoria nova esquecida num deles fazia o project_history recusá-la sem que
// a análise caísse. O front espelha a lista em apps/web/src/lib/api/types.ts (ANALYSIS_CATEGORIES).
// Severidade e profundidade não precisam de lista própria: vêm dos enums do Prisma.
export const ANALYSIS_CATEGORIES = ["bugs", "seguranca", "performance", "legibilidade", "boas_praticas"] as const;

export type AnalysisCategory = (typeof ANALYSIS_CATEGORIES)[number];
