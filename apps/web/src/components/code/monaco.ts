// Monaco empacotado pelo Vite, já configurado no @monaco-editor/react. Antes, o
// @monaco-editor/react baixava o editor da CDN jsDelivr no primeiro uso: o front dependia de um
// terceiro no ar e executava um script sem conferência de integridade. Só ./MonacoEditors
// importa este módulo, sob demanda, então o Monaco continua fora do bundle inicial.
import { loader } from "@monaco-editor/react";
import * as monaco from "monaco-editor";
import EditorWorker from "monaco-editor/editor/editor.worker?worker";
import TsWorker from "monaco-editor/language/typescript/ts.worker?worker";

// Sem isto, o worker do editor (diff das encurtações, realces) não carregava: o Vite embutia o
// arquivo cru como data: URL. O do TypeScript dá ao editor os erros e o autocompletar de TS/JS,
// como na CDN. As linguagens aceitas pela API não usam os workers de CSS/HTML/JSON.
self.MonacoEnvironment = {
  getWorker(_workerId, label) {
    if (label === "typescript" || label === "javascript") return new TsWorker();
    return new EditorWorker();
  },
};

loader.config({ monaco });

export { default as Editor, DiffEditor } from "@monaco-editor/react";
