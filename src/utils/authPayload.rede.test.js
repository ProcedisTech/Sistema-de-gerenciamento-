import { describe, expect, it } from "vitest";
import {
  extractAccessTokenFromAuthResponse,
  extractOrganizacaoIdFromAuthResponse,
  resolverPapel,
} from "./authPayload.js";

const UUID = "123e4567-e89b-12d3-a456-426614174000";

describe("rede — resolverPapel", () => {
  it("vazio ou falso vira null", () => {
    for (const v of [null, undefined, "", 0, false])
      expect(resolverPapel(v)).toBeNull();
  });

  it("aliases e níveis convergem para NIVEL_n", () => {
    const casos = {
      NIVEL_5: "NIVEL_5",
      ADMINISTRADOR: "NIVEL_5",
      ADMIN: "NIVEL_5",
      NIVEL_4: "NIVEL_4",
      NIVEL_3: "NIVEL_3",
      PROFISSIONAL: "NIVEL_3",
      NIVEL_2: "NIVEL_2",
      NIVEL_1: "NIVEL_1",
    };
    for (const [entrada, saida] of Object.entries(casos))
      expect(resolverPapel(entrada)).toBe(saida);
  });

  it("ignora caixa e espaços", () => {
    expect(resolverPapel("  admin ")).toBe("NIVEL_5");
    expect(resolverPapel("Profissional")).toBe("NIVEL_3");
    expect(resolverPapel("nivel_2")).toBe("NIVEL_2");
  });

  it("desconhecidos seguem em maiúsculas, inclusive RECEPCIONISTA e nomes do protótipo", () => {
    expect(resolverPapel("recepcionista")).toBe("RECEPCIONISTA");
    expect(resolverPapel("constructor")).toBe("CONSTRUCTOR");
    expect(resolverPapel("__proto__")).toBe("__PROTO__");
    expect(resolverPapel("toString")).toBe("TOSTRING");
    expect(resolverPapel("NIVEL_9")).toBe("NIVEL_9");
  });

  it("aceita valor não texto", () => {
    expect(resolverPapel(5)).toBe("5");
    expect(resolverPapel(true)).toBe("TRUE");
  });
});

describe("rede — extração do payload de auth (dados falsos)", () => {
  it("token na raiz ou em user, aparado", () => {
    expect(
      extractAccessTokenFromAuthResponse({ accessToken: "  tok-falso " }),
    ).toBe("tok-falso");
    expect(
      extractAccessTokenFromAuthResponse({ user: { accessToken: "u-falso" } }),
    ).toBe("u-falso");
    expect(
      extractAccessTokenFromAuthResponse({
        accessToken: "   ",
        user: { accessToken: "u-falso" },
      }),
    ).toBe("u-falso");
  });

  it("token ausente ou inválido vira null", () => {
    for (const d of [
      null,
      undefined,
      "x",
      1,
      {},
      { accessToken: 5 },
      { accessToken: "" },
      { user: null },
    ]) {
      expect(extractAccessTokenFromAuthResponse(d)).toBeNull();
    }
  });

  it("organização em qualquer dos nomes, raiz antes de user", () => {
    for (const k of [
      "organizacaoSaudeId",
      "organizationId",
      "orgId",
      "organizacaoId",
    ]) {
      expect(extractOrganizacaoIdFromAuthResponse({ [k]: UUID })).toBe(UUID);
      expect(
        extractOrganizacaoIdFromAuthResponse({ user: { [k]: UUID } }),
      ).toBe(UUID);
    }
    const outro = "00000000-0000-0000-0000-000000000001";
    expect(
      extractOrganizacaoIdFromAuthResponse({
        orgId: UUID,
        user: { orgId: outro },
      }),
    ).toBe(UUID);
    expect(
      extractOrganizacaoIdFromAuthResponse({
        orgId: "curto",
        user: { orgId: outro },
      }),
    ).toBe(outro);
  });

  it("organização inválida ou ausente vira null", () => {
    for (const d of [
      null,
      "x",
      {},
      { orgId: "nao-e-uuid" },
      { orgId: 123 },
      { user: "x" },
      { orgId: `${UUID}x` },
    ]) {
      expect(extractOrganizacaoIdFromAuthResponse(d)).toBeNull();
    }
  });
});
