import ts from "typescript";

// Checagem de tipos em memória para a ferramenta type_check (docs/specs/coderv-com-claude.md, §8).
// Nada é gravado em disco; só os arquivos de lib do próprio TypeScript são lidos.

export type CheckedLanguage = "typescript" | "javascript";

export interface TypeDiagnostic {
  line: number;
  code: number;
  message: string;
}

const MAX_DIAGNOSTICS = 20;

// O trecho é analisado isolado: imports e tipos do Node não existem aqui, e esses erros são ruído.
// 2307/2792: módulo não encontrado; 7016: módulo sem tipos; 2580/2591: `require`/`process` sem @types/node.
const IGNORED_CODES = new Set([2307, 2792, 7016, 2580, 2591]);

const BASE_OPTIONS: ts.CompilerOptions = {
  noEmit: true,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  skipLibCheck: true,
  lib: ["lib.es2022.d.ts", "lib.dom.d.ts"],
  types: [],
};

// TypeScript em modo strict, como num projeto novo, menos o noImplicitAny: sem os tipos das
// bibliotecas importadas (express, pg...), todo callback delas acusaria "any implícito".
// JavaScript sem strict: quem escreve JS não anota tipos, e o strict encheria o resultado de
// avisos de null que ninguém pediu.
const OPTIONS: Record<CheckedLanguage, ts.CompilerOptions> = {
  typescript: { ...BASE_OPTIONS, strict: true, noImplicitAny: false },
  javascript: { ...BASE_OPTIONS, allowJs: true, checkJs: true },
};

const FILE_NAME: Record<CheckedLanguage, string> = {
  typescript: "/snippet.ts",
  javascript: "/snippet.js",
};

// Os arquivos de lib não mudam; guardá-los evita reler e reprocessar o lib.dom (vários MB) a cada chamada.
const libCache = new Map<string, ts.SourceFile | undefined>();

export function typeCheck(code: string, language: CheckedLanguage): { total: number; diagnostics: TypeDiagnostic[] } {
  const options = OPTIONS[language];
  const fileName = FILE_NAME[language];
  const host = ts.createCompilerHost(options);
  const readLib = host.getSourceFile.bind(host);
  host.getSourceFile = (name, languageVersion, onError) => {
    if (name === fileName) return ts.createSourceFile(name, code, languageVersion, true);
    if (!libCache.has(name)) libCache.set(name, readLib(name, languageVersion, onError));
    return libCache.get(name);
  };
  const fileExists = host.fileExists.bind(host);
  host.fileExists = (name) => name === fileName || fileExists(name);

  const program = ts.createProgram([fileName], options, host);
  const diagnostics = ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file?.fileName === fileName && !IGNORED_CODES.has(d.code))
    .map((d) => ({
      line: d.file!.getLineAndCharacterOfPosition(d.start ?? 0).line + 1,
      code: d.code,
      message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    }));
  return { total: diagnostics.length, diagnostics: diagnostics.slice(0, MAX_DIAGNOSTICS) };
}
