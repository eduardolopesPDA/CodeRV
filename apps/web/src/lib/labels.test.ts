import { describe, expect, it } from "vitest";
import { categoryLabel } from "./labels";

describe("labels", () => {
  it("categoryLabel troca a chave da API pelo nome com acento", () => {
    expect(categoryLabel("seguranca")).toBe("Segurança");
    expect(categoryLabel("boas_praticas")).toBe("Boas práticas");
  });

  it("categoryLabel devolve a própria chave se ela for desconhecida", () => {
    expect(categoryLabel("nova_categoria")).toBe("nova_categoria");
  });
});
