import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, History } from "lucide-react";
import { cn } from "@/lib/cn";
import { buttonVariants } from "@/components/ui/Button";
import { Skeleton } from "@/components/ui/Spinner";
import { EmptyState, ErrorState } from "@/components/ui/States";
import { analysisApi } from "@/lib/api/analysis";
import { queryKeys } from "@/lib/query/keys";
import {
  formatDateTime,
  formatDuration,
  formatNumber,
  formatRelative,
} from "@/lib/format";
import { totalTokens } from "./AnalysisStats";
import {
  DEPTH_LABELS,
  SEVERITY_CLASSES,
  SEVERITY_LABELS,
  SEVERITY_ORDER,
  languageLabel,
} from "@/lib/labels";
import { useProject } from "@/features/projects/ProjectLayout";

export function HistoryPage() {
  const { project } = useProject();

  const historyQuery = useQuery({
    queryKey: queryKeys.analyses(project.id),
    queryFn: ({ signal }) => analysisApi.list(project.id, signal),
  });

  if (historyQuery.isLoading) {
    return (
      <div className="space-y-3">
        {[0, 1, 2].map((index) => (
          <Skeleton key={index} className="h-16 w-full" />
        ))}
      </div>
    );
  }

  if (historyQuery.isError) {
    return (
      <ErrorState
        message="Não consegui carregar o histórico deste projeto."
        onRetry={() => void historyQuery.refetch()}
      />
    );
  }

  const analyses = historyQuery.data ?? [];

  if (analyses.length === 0) {
    return (
      <EmptyState
        icon={<History className="h-5 w-5" />}
        title="Nenhuma revisão ainda"
        description="As revisões que você rodar neste projeto ficam salvas aqui."
        action={
          <Link to="../revisao" className={buttonVariants()}>
            Fazer a primeira revisão
          </Link>
        }
      />
    );
  }

  return (
    <ul className="space-y-2">
      {analyses.map((analysis) => (
        <li key={analysis.id}>
          <Link
            to={analysis.id}
            className="group flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-line bg-surface px-4 py-3 transition-colors hover:border-line-strong"
          >
            <span className="min-w-0 flex-1">
              <span
                className="block text-[13px] font-semibold text-ink"
                title={formatDateTime(analysis.createdAt)}
              >
                {formatRelative(analysis.createdAt)}
              </span>
              <span className="mt-0.5 block text-[11px] text-subtle">
                {languageLabel(analysis.language)} ·{" "}
                {DEPTH_LABELS[analysis.depth]}
                {analysis.durationMs !== null
                  ? ` · ${formatDuration(analysis.durationMs)}`
                  : null}
                {analysis.aiUsage
                  ? ` · ${formatNumber(totalTokens(analysis.aiUsage))} tokens`
                  : null}
              </span>
            </span>

            <span className="flex items-center gap-3">
              {SEVERITY_ORDER.map((severity) => (
                <span
                  key={severity}
                  className="flex items-center gap-1.5"
                  title={SEVERITY_LABELS[severity]}
                >
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      SEVERITY_CLASSES[severity].bar,
                    )}
                    aria-hidden
                  />
                  <span className="font-mono text-[13px] font-semibold text-ink">
                    {analysis.severityCounts[severity]}
                  </span>
                  <span className="sr-only">{SEVERITY_LABELS[severity]}</span>
                </span>
              ))}
            </span>

            <ChevronRight className="h-4 w-4 text-subtle transition-colors group-hover:text-ink" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
