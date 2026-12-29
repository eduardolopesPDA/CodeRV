import { describe, expect, it } from "vitest";
import { canRegister, parseRegistrationPolicy } from "./registration-policy";

describe("parseRegistrationPolicy", () => {
  it("sem a variável, fica aberto fora de produção", () => {
    expect(parseRegistrationPolicy(undefined, "development")).toEqual({ open: true });
    expect(parseRegistrationPolicy(undefined, undefined)).toEqual({ open: true });
  });

  it("sem a variável, fica fechado em produção", () => {
    const policy = parseRegistrationPolicy(" , ", "production");
    expect(policy.open).toBe(false);
    expect(canRegister(policy, "alguem@example.test")).toBe(false);
  });

  it('"*" abre o cadastro, inclusive em produção', () => {
    expect(parseRegistrationPolicy("*", "production")).toEqual({ open: true });
  });

  it("com lista, só os e-mails dela, sem diferença de maiúsculas e espaços", () => {
    const policy = parseRegistrationPolicy(" Ana@Example.test ,bia@example.test", "production");
    expect(canRegister(policy, "ana@example.test")).toBe(true);
    expect(canRegister(policy, " BIA@example.test ")).toBe(true);
    expect(canRegister(policy, "caio@example.test")).toBe(false);
  });
});
