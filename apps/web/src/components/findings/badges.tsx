import { Sparkles, Terminal } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SEVERITY_CLASSES, SEVERITY_LABELS, SOURCE_LABELS } from "@/lib/labels";
import type { FindingSource, Severity } from "@/lib/api/types";

export function SeverityBadge({ severity }: { severity: Severity }) {
  const classes = SEVERITY_CLASSES[severity];
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold " +
        classes.bg +
        " " +
        classes.border +
        " " +
        classes.text
      }
    >
      <span className={"h-1.5 w-1.5 rounded-full " + classes.bar} aria-hidden />
      {SEVERITY_LABELS[severity]}
    </span>
  );
}

export function SourceBadge({ source }: { source: FindingSource }) {
  if (source === "AI") {
    return (
      <Badge tone="ai">
        <Sparkles className="h-3 w-3" aria-hidden />
        {SOURCE_LABELS.AI}
      </Badge>
    );
  }
  return (
    <Badge tone="static">
      <Terminal className="h-3 w-3" aria-hidden />
      {SOURCE_LABELS.STATIC_ANALYSIS}
    </Badge>
  );
}
