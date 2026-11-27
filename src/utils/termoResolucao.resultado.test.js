import { describe, expect, it } from "vitest";
import { isAssinaturaResolvida } from "./termoResolucao";

describe("assinatura resolvida", () => {
  it("falso sem assinatura e nos status que não são ASSINADO", () => {
    expect(isAssinaturaResolvida(null)).toBe(false);
    expect(isAssinaturaResolvida({ statusCodigo: "RECUSADO" })).toBe(false);
    expect(isAssinaturaResolvida({ statusCodigo: "CANCELADO" })).toBe(false);
    expect(isAssinaturaResolvida({ statusCodigo: "PENDENTE" })).toBe(false);
  });

  it("respeita vigente e a expiração", () => {
    expect(
      isAssinaturaResolvida({ statusCodigo: "ASSINADO", vigente: false }),
    ).toBe(false);
    expect(
      isAssinaturaResolvida({ statusCodigo: "ASSINADO", vigente: true }),
    ).toBe(true);
    expect(isAssinaturaResolvida({ statusCodigo: "ASSINADO" })).toBe(true);
    expect(
      isAssinaturaResolvida({
        statusCodigo: "ASSINADO",
        expiradaEm: "2099-01-01T00:00:00Z",
      }),
    ).toBe(true);
    expect(
      isAssinaturaResolvida({
        statusCodigo: "ASSINADO",
        expiradaEm: "2000-01-01T00:00:00Z",
      }),
    ).toBe(false);
  });
});
