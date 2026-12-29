import { Lightbulb, Repeat } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { Checkbox } from "@/components/ui/Checkbox";
import { SeverityBadge, SourceBadge } from "@/components/findings/badges";
import { CATEGORY_LABELS, SEVERITY_CLASSES } from "@/lib/labels";
import type { AnalysisCategory, Finding } from "@/lib/api/types";

export function FindingCard({
  finding,
  selection,
}: {
  finding: Finding;
  /** Presente só no modo "Montar spec". */
  selection?: { checked: boolean; onToggle: () => void };
}) {
  const categoryLabel =
    CATEGORY_LABELS[finding.category as AnalysisCategory] ?? finding.category;

  return (
    <li className="relative overflow-hidden rounded-card border border-line bg-surface py-4 pl-6 pr-4 transition-colors hover:border-line-strong">
      <span
        className={cn(
          "absolute inset-y-0 left-0 w-1",
          SEVERITY_CLASSES[finding.severity].bar,
        )}
        aria-hidden
      />

      {selection ? (
        <Checkbox
          className="-ml-2 mb-2"
          label="Incluir na spec"
          aria-label={`Incluir na spec: ${categoryLabel}, ${finding.line !== null ? `linha ${finding.line}` : "arquivo todo"}`}
          checked={selection.checked}
          onChange={selection.onToggle}
        />
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={finding.severity} />
        <Badge>{categoryLabel}</Badge>
        <SourceBadge source={finding.source} />
        {finding.metadata?.ruleId ? (
          <Badge tone="accent">
            <span className="font-mono">{finding.metadata.ruleId}</span>
          </Badge>
        ) : null}
        {finding.metadata?.recurring ? (
          <Badge
            tone="accent"
            title="Este problema já apareceu em revisões anteriores deste projeto."
          >
            <Repeat className="h-3 w-3" aria-hidden />
            Recorrente
          </Badge>
        ) : null}
        <span className="mono-chip ml-auto">
          {finding.line !== null ? `linha ${finding.line}` : "arquivo todo"}
        </span>
      </div>

      <p className="mt-2.5 text-[13px] leading-relaxed text-muted">
        {finding.description}
      </p>

      {finding.suggestion ? (
        <p className="mt-3 flex gap-2 rounded-field border border-line bg-raised/50 px-3 py-2.5 text-[13px] leading-relaxed text-ink/90">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-papaya-400" />
          <span>{finding.suggestion}</span>
        </p>
      ) : null}
    </li>
  );
}
