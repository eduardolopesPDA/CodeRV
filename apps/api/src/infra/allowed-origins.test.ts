import request from "supertest";
import { describe, expect, it } from "vitest";
import { app } from "../app";
import { parseAllowedOrigins } from "./allowed-origins";

describe("parseAllowedOrigins", () => {
  it("aceita uma lista separada por vírgula e normaliza barra final", () => {
    const origins = parseAllowedOrigins(" https://coderv.app/ , http://localhost:4173", "production");
    expect([...origins]).toEqual(["https://coderv.app", "http://localhost:4173"]);
  });

  it("sem WEB_ORIGIN, fora de produção, aceita só o Vite de dev", () => {
    expect([...parseAllowedOrigins(undefined, "development")]).toEqual(["http://localhost:5173"]);
    expect([...parseAllowedOrigins(" , ", undefined)]).toEqual(["http://localhost:5173"]);
  });

  it("em produção, recusa subir sem WEB_ORIGIN", () => {
    expect(() => parseAllowedOrigins(undefined, "production")).toThrow(/WEB_ORIGIN/);
    expect(() => parseAllowedOrigins("", "production")).toThrow(/WEB_ORIGIN/);
  });

  it("recusa entrada que não é origem http(s)", () => {
    expect(() => parseAllowedOrigins("coderv.app", "production")).toThrow(/invalid/);
    expect(() => parseAllowedOrigins("ftp://coderv.app", "production")).toThrow(/invalid/);
  });
});

describe("CORS", () => {
  it("libera a origem da lista, com credenciais", async () => {
    const res = await request(app).get("/health").set("Origin", "http://localhost:5173");
    expect(res.status).toBe(200);
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
    expect(res.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("recusa outra porta do localhost com 403", async () => {
    const res = await request(app).get("/health").set("Origin", "http://localhost:6666");
    expect(res.status).toBe(403);
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});
