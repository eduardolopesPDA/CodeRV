import { describe, expect, it } from "vitest";
import { typeCheck } from "./type-check";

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

  it("mantém o strict: acesso a valor possivelmente undefined", () => {
    const code = "export function nome(u?: { nome: string }) {\n  return u.nome;\n}\n";
    expect(typeCheck(code, "typescript").diagnostics.map((d) => d.code)).toContain(18048);
  });

  it("checa JavaScript sem strict, mas pega propriedade inexistente de tipo conhecido", () => {
    const code = "const n = 1;\nn.toUppercase();\n";
    expect(typeCheck(code, "javascript").diagnostics.map((d) => d.line)).toEqual([2]);
  });
});
