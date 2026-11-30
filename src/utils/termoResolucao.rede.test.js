import { afterEach, describe, expect, it, vi } from "vitest";
import { isAssinaturaResolvida } from "./termoResolucao.js";

afterEach(() => vi.useRealTimers());

describe("rede — isAssinaturaResolvida", () => {
  it("falso para vazio e status que não resolvem", () => {
    for (const a of [null, undefined, false, 0, ""])
      expect(isAssinaturaResolvida(a)).toBe(false);
    for (const s of [
      "RECUSADO",
      "CANCELADO",
      "PENDENTE",
      "EXPIRADO",
      "assinado",
    ]) {
      expect(isAssinaturaResolvida({ statusCodigo: s, vigente: true })).toBe(
        false,
      );
    }
  });

  it("sem statusCodigo vale vigente, depois expiração", () => {
    expect(isAssinaturaResolvida({})).toBe(true);
    expect(isAssinaturaResolvida({ vigente: true })).toBe(true);
    expect(isAssinaturaResolvida({ vigente: false })).toBe(false);
    expect(
      isAssinaturaResolvida({
        vigente: false,
        expiradaEm: "2099-01-01T00:00:00Z",
      }),
    ).toBe(false);
    expect(
      isAssinaturaResolvida({
        vigente: true,
        expiradaEm: "2000-01-01T00:00:00Z",
      }),
    ).toBe(true);
    expect(
      isAssinaturaResolvida({
        statusCodigo: "",
        expiradaEm: "2000-01-01T00:00:00Z",
      }),
    ).toBe(false);
    expect(
      isAssinaturaResolvida({ statusCodigo: null, expiradaEm: null }),
    ).toBe(true);
  });

  it("vigente que não é booleano cai na expiração", () => {
    expect(
      isAssinaturaResolvida({ statusCodigo: "ASSINADO", vigente: "false" }),
    ).toBe(true);
    expect(
      isAssinaturaResolvida({
        statusCodigo: "ASSINADO",
        vigente: 0,
        expiradaEm: "2000-01-01T00:00:00Z",
      }),
    ).toBe(false);
  });

  it("expiração compara com o relógio atual", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-06-15T12:00:00Z"));
    const com = (expiradaEm) =>
      isAssinaturaResolvida({ statusCodigo: "ASSINADO", expiradaEm });
    expect(com("2026-06-15T12:00:01Z")).toBe(true);
    expect(com("2026-06-15T12:00:00Z")).toBe(false);
    expect(com("2026-06-15T11:59:59Z")).toBe(false);
    // data sem hora não é instante válido: não resolve
    expect(com("2026-06-16")).toBe(false);
    expect(com("2026-06-16T00:00:00Z")).toBe(true);
  });
});
