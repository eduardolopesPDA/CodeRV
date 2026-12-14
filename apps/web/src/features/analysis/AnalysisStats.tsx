import type { ReactNode } from "react";
import { Coins, Cpu, Timer, Wrench } from "lucide-react";
import { formatDuration, formatNumber, formatUsd, plural } from "@/lib/format";
import type { AiUsage } from "@/lib/api/types";

// Tokens de entrada incluem os lidos e gravados no cache: é o tamanho real do prompt.
export function promptTokens(usage: AiUsage): number {
  return usage.inputTokens + usage.cacheReadTokens + usage.cacheWriteTokens;
}

export function totalTokens(usage: AiUsage): number {
  return promptTokens(usage) + usage.outputTokens;
}

interface AnalysisStatsProps {
  durationMs: number | null;
  aiUsage: AiUsage | null;
}

export function AnalysisStats({ durationMs, aiUsage }: AnalysisStatsProps) {
  if (durationMs === null && aiUsage === null) return null;

  return (
    <dl className="mt-4 flex flex-wrap gap-x-6 gap-y-3 border-t border-line pt-4">
      {durationMs !== null ? (
        <Stat icon={<Timer className="h-3.5 w-3.5" />} label="Tempo da análise">
          {formatDuration(durationMs)}
        </Stat>
      ) : null}
      {aiUsage ? (
        <>
          <Stat icon={<Cpu className="h-3.5 w-3.5" />} label="Tokens da IA">
            {formatNumber(promptTokens(aiUsage))} entrada ·{" "}
            {formatNumber(aiUsage.outputTokens)} saída
          </Stat>
          {aiUsage.costUsd !== null ? (
            <Stat
              icon={<Coins className="h-3.5 w-3.5" />}
              label="Custo estimado"
            >
              {formatUsd(aiUsage.costUsd)}
            </Stat>
          ) : null}
          {aiUsage.rounds !== undefined ? (
            <Stat
              icon={<Wrench className="h-3.5 w-3.5" />}
              label="Rodadas e ferramentas"
            >
              {plural(aiUsage.rounds, "rodada", "rodadas")} ·{" "}
              {describeToolCalls(aiUsage.toolCalls ?? {})}
            </Stat>
          ) : null}
          <Stat label="Modelo">
            <span className="font-mono">{aiUsage.model}</span>
          </Stat>
        </>
      ) : null}
    </dl>
  );
}

function describeToolCalls(toolCalls: Record<string, number>): string {
  const entries = Object.entries(toolCalls);
  if (entries.length === 0) return "nenhuma ferramenta";
  return entries.map(([name, count]) => `${name} ×${count}`).join(", ");
}

function Stat({
  icon,
  label,
  children,
}: {
  icon?: ReactNode;
  label: string;
  children: ReactNode;
}) {
  return (
    <div>
      <dt className="flex items-center gap-1.5 text-[11px] text-subtle">
        {icon}
        {label}
      </dt>
      <dd className="mt-0.5 text-[13px] font-medium text-ink">{children}</dd>
    </div>
  );
}
