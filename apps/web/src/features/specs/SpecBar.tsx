import { FileText } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { plural } from "@/lib/format";

/** Barra fixa do modo "Montar spec": contagem, atalhos e o botão de gerar. */
export function SpecBar({
  count,
  loading,
  onSelectHighAndMedium,
  onClear,
  onGenerate,
}: {
  count: number;
  loading: boolean;
  onSelectHighAndMedium: () => void;
  onClear: () => void;
  onGenerate: () => void;
}) {
  return (
    <div
      role="region"
      aria-label="Montar spec"
      className="sticky bottom-3 z-20 flex flex-wrap items-center gap-2 rounded-card border border-papaya-500/40 bg-surface px-4 py-3 shadow-pop"
    >
      <p
        aria-live="polite"
        className="mr-auto text-[13px] font-semibold text-ink"
      >
        {plural(count, "item marcado", "itens marcados")}
      </p>
      <Button size="sm" variant="ghost" onClick={onSelectHighAndMedium}>
        Marcar Alta e Média
      </Button>
      <Button
        size="sm"
        variant="ghost"
        onClick={onClear}
        disabled={count === 0}
      >
        Limpar
      </Button>
      <Button
        size="sm"
        onClick={onGenerate}
        loading={loading}
        disabled={count === 0}
      >
        <FileText className="h-3.5 w-3.5" />
        Gerar spec
      </Button>
    </div>
  );
}
