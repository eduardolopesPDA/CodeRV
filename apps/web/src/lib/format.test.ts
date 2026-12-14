import { describe, expect, it } from "vitest";
import { firstName, formatChars, formatUsd, initials, plural } from "./format";

describe("format", () => {
  it("plural escolhe a forma pelo número", () => {
    expect(plural(1, "achado", "achados")).toBe("1 achado");
    expect(plural(0, "achado", "achados")).toBe("0 achados");
    expect(plural(3, "achado", "achados")).toBe("3 achados");
  });

  it("formatChars abrevia a partir de mil, com vírgula", () => {
    expect(formatChars(999)).toBe("999 caracteres");
    expect(formatChars(1500)).toBe("1,5k caracteres");
  });

  it("formatUsd mostra 4 casas para frações de centavo", () => {
    expect(formatUsd(0.00064)).toBe("US$ 0,0006");
    expect(formatUsd(1.5)).toBe("US$ 1,50");
    expect(formatUsd(0)).toBe("US$ 0,00");
  });

  it("initials e firstName lidam com espaços extras", () => {
    expect(initials("  Ana   Maria Souza ")).toBe("AS");
    expect(initials("ana")).toBe("AN");
    expect(initials("   ")).toBe("?");
    expect(firstName("  Ana Maria")).toBe("Ana");
  });
});
