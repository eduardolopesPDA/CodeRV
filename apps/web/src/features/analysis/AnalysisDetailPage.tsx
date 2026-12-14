import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import { CodeEditor } from "@/components/code/CodeEditor";
import { Skeleton } from "@/components/ui/Spinner";
import { ErrorState } from "@/components/ui/States";
import { analysisApi } from "@/lib/api/analysis";
import { queryKeys } from "@/lib/query/keys";
import { formatChars } from "@/lib/format";
import { languageLabel } from "@/lib/labels";
import { AnalysisResults } from "./AnalysisResults";

export function AnalysisDetailPage() {
  const { analysisId = "" } = useParams();

  const analysisQuery = useQuery({
    queryKey: queryKeys.analysis(analysisId),
    queryFn: ({ signal }) => analysisApi.get(analysisId, signal),
    enabled: Boolean(analysisId),
    retry: false,
  });

  const backLink = (
    <Link
      to=".."
      relative="path"
      className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-subtle transition-colors hover:text-ink"
    >
      <ArrowLeft className="h-4 w-4" />
      Voltar para o histórico
    </Link>
  );

  if (analysisQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-72 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (analysisQuery.isError || !analysisQuery.data) {
    return (
      <div className="space-y-4">
        {backLink}
        <ErrorState
          message="Não consegui abrir esta revisão. Ela pode não existir mais."
          onRetry={() => void analysisQuery.refetch()}
        />
      </div>
    );
  }

  const analysis = analysisQuery.data;

  return (
    <div className="space-y-6">
      {backLink}
      <CodeEditor
        language={analysis.language}
        value={analysis.code}
        height="360px"
        toolbar={
          <>
            <span className="mono-chip">
              {languageLabel(analysis.language)}
            </span>
            <span className="text-[11px] text-subtle">somente leitura</span>
            <span className="ml-auto font-mono text-[11px] text-subtle">
              {formatChars(analysis.code.length)}
            </span>
          </>
        }
      />
      <AnalysisResults analysis={analysis} />
    </div>
  );
}
