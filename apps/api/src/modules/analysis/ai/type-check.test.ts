import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { typeCheck } from "./type-check";

// Arquivo "do servidor" com um valor que não pode aparecer nos diagnósticos.
const serverDir = mkdtempSync(path.join(tmpdir(), "coderv-type-check-"));
const SERVER_VALUE = "valor-que-mora-no-disco-do-servidor";
const serverTs = path.join(serverDir, "segredo.ts").replace(/\\/g, "/");
const serverJson = path.join(serverDir, "config.json").replace(/\\/g, "/");
writeFileSync(serverTs, `export const VALOR = "${SERVER_VALUE}" as const;\n`);
writeFileSync(serverJson, JSON.stringify({ chaveSecreta: SERVER_VALUE }));
afterAll(() => rmSync(serverDir, { recursive: true, force: true }));

const leaks = (code: string, language: "typescript" | "javascript" = "typescript") =>
  JSON.stringify(typeCheck(code, language).diagnostics).match(/valor-que-mora|chaveSecreta|segredo|config\.json/);

describe("typeCheck", () => {
  it("aponta erro de tipo real com a linha", () => {
    const result = typeCheck('const n: number = "texto";\n', "typescript");
    expect(result.diagnostics).toEqual([expect.objectContaining({ line: 1, code: 2322 })]);
  });

  it("ignora import de módulo inexistente e tipos do Node", () => {
    const code =
      'import x from "biblioteca-que-nao-existe";\nconst a = require("fs");\nprocess.env.X;\nexport { x, a };\n';
    expect(typeCheck(code, "typescript").diagnostics).toEqual([]);
  });

  it("não acusa any implícito em callbacks de bibliotecas sem tipos", () => {
    const code =
      'import express from "express";\nconst app = express();\napp.get("/", (req, res) => res.json(req.query));\n';
    expect(typeCheck(code, "typescript").diagnostics).toEqual([]);
  });

  it("não lê arquivos do servidor por import, nem pelo caminho absoluto", () => {
    expect(leaks(`import { VALOR } from "${serverTs.replace(/\.ts$/, "")}";\nconst x: "zzz" = VALOR;\n`)).toBeNull();
    expect(leaks(`import { VALOR } from "${serverTs}";\nconst x: "zzz" = VALOR;\n`)).toBeNull();
  });

  it("não lê JSON do servidor", () => {
    expect(leaks(`import cfg from "${serverJson}";\nconst x: number = cfg;\n`)).toBeNull();
  });

  it("ignora /// <reference path> para arquivos do servidor, em TS e em JS", () => {
    const code = `/// <reference path="${serverTs}" />\nconst x: "zzz" = VALOR;\n`;
    expect(leaks(code)).toBeNull();
    expect(
      leaks(`/// <reference path="${serverTs}" />\n/** @type {"zzz"} */\nconst x = VALOR;\n`, "javascript")
    ).toBeNull();
  });

  it("continua usando as libs do TypeScript (Promise, Map, DOM)", () => {
    const code =
      "const m = new Map<string, number>();\nconst p: Promise<number> = Promise.resolve(m.size);\ndocument.title = 1;\n";
    expect(typeCheck(code, "typescript").diagnostics).toEqual([expect.objectContaining({ line: 3, code: 2322 })]);
  });

  it("mantém o strict: acesso a valor possivelmente undefined", () => {
    const code = "export function nome(u?: { nome: string }) {\n  return u.nome;\n}\n";
    expect(typeCheck(code, "typescript").diagnostics.map((d) => d.code)).toContain(18048);
  });

  it("checa JavaScript sem strict, mas pega propriedade inexistente de tipo conhecido", () => {
    const code = "const n = 1;\nn.toUppercase();\n";
    expect(typeCheck(code, "javascript").diagnostics.map((d) => d.line)).toEqual([2]);
  });
});
