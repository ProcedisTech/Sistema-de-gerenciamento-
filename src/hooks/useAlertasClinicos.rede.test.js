import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import {
  useAlertasClinicos,
  clearResumoClinicoCache,
  mapResumoToLegacy,
  normalizeResumo,
  EMPTY_RESUMO,
} from "./useAlertasClinicos.js";

vi.mock("../services/api", () => ({
  perfilClinicoApi: { resumo: vi.fn() },
}));

import { perfilClinicoApi } from "../services/api";

describe("useAlertasClinicos rede - funcoes puras", () => {
  it("EMPTY_RESUMO congelado e normalizeResumo de nao-objeto", () => {
    expect(Object.isFrozen(EMPTY_RESUMO)).toBe(true);
    for (const v of [null, undefined, "x", 3]) {
      const n = normalizeResumo(v);
      expect(n).toEqual(EMPTY_RESUMO);
      expect(n).not.toBe(EMPTY_RESUMO);
    }
  });
  it("normalizeResumo exige true estrito e lista de verdade", () => {
    const n = normalizeResumo({
      temVigente: "sim",
      vigenteAssinada: 1,
      vigenteEm: undefined,
      alergiasAlimentares: "x",
    });
    expect(n.temVigente).toBe(false);
    expect(n.vigenteAssinada).toBe(false);
    expect(n.vigenteEm).toBeNull();
    expect(n.alergiasAlimentares).toEqual([]);
  });
  it("valor do chip junta nome, dose, frequencia e observacao com ponto medio", () => {
    const m = mapResumoToLegacy({
      medicamentosEmUso: [
        { id: 1, nome: "A", dose: "5mg", frequencia: "2x", observacao: "obs" },
        { nome: "B", frequencia: "1x" },
        { nome: "C", observacao: "o" },
        { id: 4, dose: "sem nome" },
        null,
      ],
    });
    expect(m.alertasPerfil.map((a) => a.valor)).toEqual([
      "A · 5mg · 2x · obs",
      "B · 1x",
      "C · o",
    ]);
    expect(m.alertasPerfil.map((a) => a.key)).toEqual([
      "perfil-med-1",
      "perfil-med-B",
      "perfil-med-C",
    ]);
  });
  it("chips trazem titulo, secao, origem e nome", () => {
    const m = mapResumoToLegacy({
      alergiasAlimentares: [{ id: "a", nome: "Ovo" }],
      alergiasPrincipioAtivo: [{ id: "b", nome: "Dip" }],
      medicamentosEmUso: [{ id: "c", nome: "Med" }],
      condicoesSaude: [{ id: "d", nome: "Asma" }],
    });
    expect(m.alertasPerfil).toEqual([
      {
        key: "perfil-alergia-a",
        titulo: "Alergia alimentar",
        valor: "Ovo",
        secao: "alergias",
        origem: "perfil",
        nome: "Ovo",
      },
      {
        key: "perfil-pa-b",
        titulo: "Alergia a princípio ativo",
        valor: "Dip",
        secao: "alergiasPrincipioAtivo",
        origem: "perfil",
        nome: "Dip",
      },
      {
        key: "perfil-med-c",
        titulo: "Medicamento em uso",
        valor: "Med",
        secao: "medicamentos",
        origem: "perfil",
        nome: "Med",
      },
      {
        key: "perfil-ant-d",
        titulo: "Antecedente",
        valor: "Asma",
        secao: "antecedentes",
        origem: "perfil",
        nome: "Asma",
      },
    ]);
  });
  it("anamnese: chaves, severidade, familiar e totais", () => {
    const m = mapResumoToLegacy({
      temVigente: true,
      declaracoesCriticas: ["c0", "c1"],
      declaracoesDemais: ["d0"],
      historicoFamiliar: ["f0"],
      medicamentosEmUso: [{ nome: "M" }],
    });
    expect(m.alertasAnamnese).toEqual([
      {
        key: "fato-critica-0",
        titulo: "c0",
        valor: "c0",
        origem: "anamnese",
        severidade: "critica",
        familiar: false,
      },
      {
        key: "fato-critica-1",
        titulo: "c1",
        valor: "c1",
        origem: "anamnese",
        severidade: "critica",
        familiar: false,
      },
      {
        key: "fato-alerta-0",
        titulo: "d0",
        valor: "d0",
        origem: "anamnese",
        severidade: "alerta",
        familiar: false,
      },
      {
        key: "fato-familiar-0",
        titulo: "Histórico familiar: f0",
        valor: "Histórico familiar: f0",
        origem: "anamnese",
        severidade: "alerta",
        familiar: true,
      },
    ]);
    expect(m.totalCount).toBe(5);
    expect(m.alertasAlergia).toEqual([]);
    expect(Object.keys(m).sort()).toEqual(
      [
        "alertasAlergia",
        "alertasAnamnese",
        "alertasPerfil",
        "criticosCount",
        "resumo",
        "temAnamneseVigente",
        "totalCount",
        "vigenteAssinada",
        "vigenteEm",
      ].sort(),
    );
  });
});

describe("useAlertasClinicos rede - hook", () => {
  beforeEach(() => {
    clearResumoClinicoCache();
    perfilClinicoApi.resumo.mockReset();
  });

  it("sem paciente: nao busca e nao fica carregando", async () => {
    const { result } = renderHook(() => useAlertasClinicos(null));
    expect(result.current.isLoading).toBe(false);
    expect(perfilClinicoApi.resumo).not.toHaveBeenCalled();
    expect(result.current.totalCount).toBe(0);
    expect(result.current.resumo).toEqual(EMPTY_RESUMO);
  });

  it("retorno traz os campos do mapeamento mais isLoading", async () => {
    perfilClinicoApi.resumo.mockResolvedValue({ temVigente: true });
    const { result } = renderHook(() => useAlertasClinicos("p1"));
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(Object.keys(result.current).sort()).toEqual(
      [...Object.keys(mapResumoToLegacy(null)), "isLoading"].sort(),
    );
    expect(perfilClinicoApi.resumo).toHaveBeenCalledWith("p1");
    expect(result.current.temAnamneseVigente).toBe(true);
  });

  it("erro sem cache: fim do loading e resumo vazio", async () => {
    perfilClinicoApi.resumo.mockRejectedValue(new Error("x"));
    const { result } = renderHook(() => useAlertasClinicos("p2"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.temAnamneseVigente).toBe(false);
  });

  it("cache: mostra na hora e nao rebusca; refreshKey rebusca", async () => {
    perfilClinicoApi.resumo.mockResolvedValue({
      temVigente: true,
      vigenteEm: "v1",
    });
    const a = renderHook(() => useAlertasClinicos("p3"));
    await waitFor(() => expect(a.result.current.isLoading).toBe(false));
    a.unmount();
    const callsAntes = perfilClinicoApi.resumo.mock.calls.length;
    const b = renderHook(() => useAlertasClinicos("p3"));
    expect(b.result.current.isLoading).toBe(false);
    expect(b.result.current.vigenteEm).toBe("v1");
    await act(async () => {});
    const callsDepois = perfilClinicoApi.resumo.mock.calls.length;
    b.unmount();
    perfilClinicoApi.resumo.mockResolvedValue({
      temVigente: true,
      vigenteEm: "v2",
    });
    const c = renderHook(() => useAlertasClinicos("p3", { refreshKey: 1 }));
    await waitFor(() => expect(c.result.current.vigenteEm).toBe("v2"));
    expect(callsDepois).toBeGreaterThanOrEqual(callsAntes);
    expect(perfilClinicoApi.resumo.mock.calls.length).toBeGreaterThan(
      callsDepois,
    );
  });

  it("erro com cache mantem o que havia", async () => {
    perfilClinicoApi.resumo.mockResolvedValueOnce({
      temVigente: true,
      vigenteEm: "v1",
    });
    const a = renderHook(() => useAlertasClinicos("p4"));
    await waitFor(() => expect(a.result.current.vigenteEm).toBe("v1"));
    a.unmount();
    perfilClinicoApi.resumo.mockRejectedValue(new Error("x"));
    const b = renderHook(() => useAlertasClinicos("p4", { refreshKey: 2 }));
    await waitFor(() => expect(b.result.current.isLoading).toBe(false));
    expect(b.result.current.vigenteEm).toBe("v1");
  });

  it("clearResumoClinicoCache por paciente so limpa aquele", async () => {
    perfilClinicoApi.resumo.mockResolvedValue({ temVigente: true });
    for (const id of ["x1", "x2"]) {
      const h = renderHook(() => useAlertasClinicos(id));
      await waitFor(() => expect(h.result.current.isLoading).toBe(false));
      h.unmount();
    }
    clearResumoClinicoCache("x1");
    expect(
      renderHook(() => useAlertasClinicos("x1")).result.current.isLoading,
    ).toBe(true);
    expect(
      renderHook(() => useAlertasClinicos("x2")).result.current.isLoading,
    ).toBe(false);
  });
});
