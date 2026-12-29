import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog } from "@/components/ui/Dialog";
import { useToast } from "@/components/ui/Toast";
import type { Spec } from "@/lib/api/types";

export function SpecDialog({
  spec,
  fileName,
  onClose,
}: {
  spec: Spec | null;
  fileName: string;
  onClose: () => void;
}) {
  const toast = useToast();

  async function copy(content: string) {
    try {
      await navigator.clipboard.writeText(content);
      toast.success("Spec copiada", "Cole no seu agente de código.");
    } catch {
      toast.error("Não consegui copiar", "Use o botão Baixar .md.");
    }
  }

  function download(content: string) {
    const url = URL.createObjectURL(
      new Blob([content], { type: "text/markdown;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog
      open={spec !== null}
      onClose={onClose}
      size="lg"
      title={spec?.title ?? "Spec"}
      description="Salva nesta revisão. Entregue a um agente de código, como Claude Code, Cursor ou Copilot."
      footer={
        spec ? (
          <>
            <Button variant="outline" onClick={() => download(spec.content)}>
              <Download className="h-4 w-4" />
              Baixar .md
            </Button>
            <Button onClick={() => void copy(spec.content)}>
              <Copy className="h-4 w-4" />
              Copiar
            </Button>
          </>
        ) : null
      }
    >
      {/* Texto puro: a spec tem trechos de código do usuário e não é renderizada como HTML. */}
      <pre
        tabIndex={0}
        aria-label="Conteúdo da spec"
        className="max-h-[55vh] overflow-auto whitespace-pre-wrap break-words rounded-field border border-line bg-raised/50 p-3 font-mono text-[12px] leading-relaxed text-ink"
      >
        {spec?.content}
      </pre>
    </Dialog>
  );
}
