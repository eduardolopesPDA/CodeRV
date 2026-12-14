import request from "supertest";
import { describe, expect, it } from "vitest";
import vercelApp from "./vercel";

describe("entrada da Vercel", () => {
  it("serve a API sob /api", async () => {
    const response = await request(vercelApp).get("/api/health").expect(200);
    expect(response.body).toEqual({ status: "ok" });
  });

  it("não responde fora de /api (lá fica o front)", async () => {
    await request(vercelApp).get("/health").expect(404);
  });

  it("roda como produção", () => {
    expect(process.env.NODE_ENV).toBe("production");
  });
});
