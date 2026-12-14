import { Suspense, useRef, type ReactNode } from "react";
import type { BeforeMount, OnMount } from "@monaco-editor/react";
import { cn } from "@/lib/cn";
import { Spinner } from "@/components/ui/Spinner";
import { Editor } from "./MonacoEditors";

/** Mostrado enquanto o Monaco carrega (o chunk dele e, depois, o próprio editor). */
export function EditorLoading({ height }: { height?: string | number }) {
  return (
    <div
      style={{ height }}
      className="flex h-full w-full items-center justify-center bg-carbon-900"
    >
      <Spinner className="text-papaya-500" />
    </div>
  );
}

const MONACO_LANGUAGE_MAP: Record<string, string> = {
  javascript: "javascript",
  jsx: "javascript",
  typescript: "typescript",
  tsx: "typescript",
  python: "python",
  java: "java",
  go: "go",
  rust: "rust",
  php: "php",
  csharp: "csharp",
  json: "json",
  html: "html",
  css: "css",
  sql: "sql",
  shell: "shell",
  bash: "shell",
};

export function monacoLanguageFor(language: string): string {
  return MONACO_LANGUAGE_MAP[language.toLowerCase()] ?? "plaintext";
}

/** Tema do CodeRV no Monaco; também usado pelo diff das encurtações. */
export const defineTheme: BeforeMount = (monaco) => {
  monaco.editor.defineTheme("coderv", {
    base: "vs-dark",
    inherit: true,
    rules: [
      { token: "comment", foreground: "7A8291", fontStyle: "italic" },
      { token: "keyword", foreground: "FFAB4D" },
      { token: "string", foreground: "3DDC97" },
      { token: "number", foreground: "FFC680" },
      { token: "type", foreground: "3FC1E9" },
      { token: "delimiter", foreground: "9AA0AF" },
    ],
    colors: {
      "editor.background": "#0B0C10",
      "editor.foreground": "#E1E3E8",
      // #3A4049 dava 1,87:1 no fundo do editor; os achados citam linhas, então elas precisam ser legíveis.
      "editorLineNumber.foreground": "#7A8291",
      "editorLineNumber.activeForeground": "#9AA0AF",
      "editorCursor.foreground": "#FF8000",
      "editor.selectionBackground": "#FF800033",
      "editor.inactiveSelectionBackground": "#FF800018",
      "editor.lineHighlightBackground": "#0F1116",
      "editor.lineHighlightBorder": "#00000000",
      "editorGutter.background": "#0B0C10",
      "editorIndentGuide.background1": "#1B1E25",
      "editorIndentGuide.activeBackground1": "#2E323C",
      "editorWidget.background": "#161920",
      "editorWidget.border": "#2E323C",
      "input.background": "#0F1116",
      "input.border": "#2E323C",
      focusBorder: "#FF8000",
      "scrollbarSlider.background": "#2E323C80",
      "scrollbarSlider.hoverBackground": "#2E323CB0",
    },
  });
};

interface CodeEditorProps {
  language: string;
  value: string;
  /** Sem onChange, o editor fica somente leitura. */
  onChange?: (value: string) => void;
  height?: string;
  toolbar?: ReactNode;
  className?: string;
  /** Nome do editor para leitores de tela (sem ele, o Monaco anuncia só "Editor content"). */
  ariaLabel?: string;
}

export function CodeEditor({
  language,
  value,
  onChange,
  height = "420px",
  toolbar,
  className,
  ariaLabel,
}: CodeEditorProps) {
  const editable = Boolean(onChange);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMount: OnMount = (editor, monaco) => {
    editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => {
      /* sem ação de save — evita o "save" nativo do browser em alguns casos */
    });
  };

  return (
    <div
      ref={containerRef}
      className={cn(
        "overflow-hidden rounded-card border border-line bg-carbon-900",
        className,
      )}
    >
      {toolbar ? (
        <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface/60 px-3 py-2">
          {toolbar}
        </div>
      ) : null}
      <Suspense fallback={<EditorLoading height={height} />}>
        <Editor
          height={height}
          language={monacoLanguageFor(language)}
          value={value}
          theme="coderv"
          beforeMount={defineTheme}
          onMount={handleMount}
          onChange={(next) => onChange?.(next ?? "")}
          loading={<EditorLoading />}
          options={{
            ariaLabel:
              ariaLabel ??
              (editable
                ? "Código para revisar. Ctrl+M faz a tecla Tab sair do editor."
                : "Código analisado, somente leitura"),
            readOnly: !editable,
            minimap: { enabled: false },
            fontSize: 13,
            lineHeight: 21,
            fontFamily:
              "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
            fontLigatures: false,
            padding: { top: 16, bottom: 16 },
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorBlinking: "smooth",
            renderLineHighlight: "all",
            bracketPairColorization: { enabled: true },
            guides: { indentation: true },
            tabSize: 2,
            wordWrap: "off",
            overviewRulerLanes: 0,
            folding: true,
            lineNumbersMinChars: 3,
          }}
        />
      </Suspense>
      {editable ? (
        // No editor, Tab insere indentação; o atalho para sair não aparecia em lugar nenhum.
        <p className="border-t border-line bg-surface/60 px-3 py-1.5 text-[11px] text-subtle">
          Tab insere indentação. Para sair do editor pelo teclado, pressione{" "}
          <kbd className="mono-chip">Ctrl</kbd> +{" "}
          <kbd className="mono-chip">M</kbd> e depois Tab.
        </p>
      ) : null}
    </div>
  );
}
