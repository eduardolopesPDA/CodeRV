import path from "node:path";
import ts from "typescript";

// Checagem de tipos em memória para a ferramenta type_check (docs/specs/coderv-com-claude.md, §8).
// Nada é gravado em disco, e o compilador só enxerga o trecho e os arquivos de lib do próprio
// TypeScript. O código é do usuário: com o host padrão, um `import "../../algum/arquivo"` ou um
// `/// <reference path>` fazia o compilador ler arquivos do servidor, e o conteúdo voltava nos
// diagnósticos (ex.: `Type '"valor-do-arquivo"' is not assignable...`).

export type CheckedLanguage = "typescript" | "javascript";

/** Linguagens em que dá para checar tipos (ferramenta type_check e validação das encurtações). */
export function isTypeCheckable(language: string): language is CheckedLanguage {
  return language === "typescript" || language === "javascript";
}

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
  // Imports e `/// <reference path>` não entram no programa (os erros de módulo são ignorados acima).
  noResolve: true,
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
// Só entram arquivos da pasta de lib, então o cache tem tamanho fixo.
const libCache = new Map<string, ts.SourceFile | undefined>();

const normalize = (name: string) => name.replace(/\\/g, "/").toLowerCase();
// Pasta dos lib.*.d.ts do TypeScript instalado: o único lugar do disco que a checagem pode ler.
const LIB_DIR = normalize(path.dirname(ts.getDefaultLibFilePath({}))) + "/";
const isLibFile = (name: string) => {
  const normalized = normalize(name);
  return normalized.startsWith(LIB_DIR) && normalized.endsWith(".d.ts") && !normalized.includes("..");
};

// Todos os diagnósticos do trecho. A validação das encurtações precisa da lista inteira: cortada,
// um erro novo depois do 20º passava despercebido.
export function typeDiagnostics(code: string, language: CheckedLanguage): TypeDiagnostic[] {
  const options = OPTIONS[language];
  const fileName = FILE_NAME[language];
  const host = ts.createCompilerHost(options);
  const readLib = host.getSourceFile.bind(host);
  host.getSourceFile = (name, languageVersion, onError) => {
    if (name === fileName) return ts.createSourceFile(name, code, languageVersion, true);
    if (!isLibFile(name)) return undefined;
    if (!libCache.has(name)) libCache.set(name, readLib(name, languageVersion, onError));
    return libCache.get(name);
  };
  const fileExists = host.fileExists.bind(host);
  host.fileExists = (name) => name === fileName || (isLibFile(name) && fileExists(name));
  const readFile = host.readFile.bind(host);
  host.readFile = (name) => (isLibFile(name) ? readFile(name) : undefined);
  host.directoryExists = (name) => normalize(name + "/").startsWith(LIB_DIR);
  host.getDirectories = () => [];

  const program = ts.createProgram([fileName], options, host);
  return ts
    .getPreEmitDiagnostics(program)
    .filter((d) => d.file?.fileName === fileName && !IGNORED_CODES.has(d.code))
    .map((d) => ({
      line: d.file!.getLineAndCharacterOfPosition(d.start ?? 0).line + 1,
      code: d.code,
      message: ts.flattenDiagnosticMessageText(d.messageText, "\n"),
    }));
}

// Para a ferramenta type_check: os 20 primeiros bastam para a IA, e o total diz se houve corte.
export function typeCheck(code: string, language: CheckedLanguage): { total: number; diagnostics: TypeDiagnostic[] } {
  const diagnostics = typeDiagnostics(code, language);
  return { total: diagnostics.length, diagnostics: diagnostics.slice(0, MAX_DIAGNOSTICS) };
}
