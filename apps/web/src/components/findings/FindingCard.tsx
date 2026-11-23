import { useState, type ReactNode } from "react";
import { ChevronDown, Lightbulb, MessageSquare } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/ui/Badge";
import { CodeBlock, ConfidenceMeter } from "@/components/ui/Data";
import {
  ClassificationBadge,
  SeverityBadge,
  SourceBadge,
} from "@/components/findings/badges";
import { SEVERITY_CLASSES } from "@/lib/labels";
import type { Finding } from "@/lib/api/types";

export function FindingCard({ finding }: { finding: Finding }) {
  const [open, setOpen] = useState(false);

  return (
    <li className="relative overflow-hidden rounded-card border border-line bg-surface transition-colors hover:border-line-strong">
      <span
        className={cn(
          "absolute inset-y-0 left-0 w-1",
          SEVERITY_CLASSES[finding.severity].bar,
        )}
        aria-hidden
      />

      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="flex w-full items-start gap-3 py-4 pl-6 pr-4 text-left"
      >
        <span className="min-w-0 flex-1 space-y-2.5">
          <span className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={finding.severity} />
            <ClassificationBadge classification={finding.classification} />
            <SourceBadge source={finding.source} />
            {finding.source === "AI" ? (
              <ConfidenceMeter value={finding.confidence} />
            ) : null}
            <span className="mono-chip ml-auto max-w-full truncate">
              {finding.location}
            </span>
          </span>
          <span
            className={cn(
              "block text-[13px] leading-relaxed text-muted",
              !open && "line-clamp-2",
            )}
          >
            {finding.description}
          </span>
        </span>
        <ChevronDown
          className={cn(
            "mt-1 h-4 w-4 shrink-0 text-subtle transition-transform duration-200",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div className="space-y-4 border-t border-line py-4 pl-6 pr-4">
          <section>
            <SectionTitle icon={<MessageSquare className="h-3.5 w-3.5" />}>
              Evidência
            </SectionTitle>
            <CodeBlock className="mt-2">{finding.evidence}</CodeBlock>
          </section>

          {finding.suggestion ? (
            <section>
              <SectionTitle icon={<Lightbulb className="h-3.5 w-3.5" />}>
                Sugestão
              </SectionTitle>
              <p className="mt-2 text-[13px] leading-relaxed text-muted">
                {finding.suggestion}
              </p>
            </section>
          ) : null}

          {finding.metadata?.ruleIdentifier || finding.metadata?.ruleId ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] text-subtle">
                Regra aplicada:
              </span>
              <Badge tone="accent">
                <span className="font-mono">
                  {finding.metadata.ruleIdentifier ?? finding.metadata.ruleId}
                </span>
              </Badge>
            </div>
          ) : null}
        </div>
      ) : null}
    </li>
  );
}

function SectionTitle({
  icon,
  children,
}: {
  icon?: ReactNode;
  children: ReactNode;
}) {
  return (
    <h4 className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-subtle">
      {icon}
      {children}
    </h4>
  );
}
