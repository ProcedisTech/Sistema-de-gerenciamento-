import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useTermosPendentes } from "./useTermosPendentes.js";

vi.mock("../services/api", () => ({
  termosApi: { resolver: vi.fn() },
}));

import { termosApi } from "../services/api";

describe("useTermosPendentes: rede de caracterizacao", () => {
  beforeEach(() => {
    termosApi.resolver.mockReset();
  });

  it("pede a resolucao com paciente e catalogo; atendimento so entra quando existe", async () => {
    termosApi.resolver.mockResolvedValue({ faltantes: [] });
    const a = renderHook(() =>
      useTermosPendentes("p1", { catalogoIds: ["c1", "c2"] }),
    );
    await waitFor(() => expect(a.result.current.isLoading).toBe(false));
    expect(termosApi.resolver).toHaveBeenCalledTimes(1);
    expect(termosApi.resolver.mock.calls[0][0]).toEqual({
      pacienteId: "p1",
      catalogoIds: ["c1", "c2"],
    });
    expect("atendimentoId" in termosApi.resolver.mock.calls[0][0]).toBe(false);

    const b = renderHook(() =>
      useTermosPendentes("p2", { atendimentoId: "at-9" }),
    );
    await waitFor(() => expect(b.result.current.isLoading).toBe(false));
    expect(termosApi.resolver.mock.calls[1][0]).toEqual({
      pacienteId: "p2",
      catalogoIds: [],
      atendimentoId: "at-9",
    });
  });

  it("carrega com isLoading verdadeiro e devolve a resolucao crua com id e titulo", async () => {
    const dto = {
      faltantes: [{ termoId: 7, titulo: "Termo sete" }, { termoId: 8 }],
    };
    let soltar;
    termosApi.resolver.mockReturnValue(new Promise((r) => (soltar = r)));
    const { result } = renderHook(() => useTermosPendentes("p1"));
    expect(result.current.isLoading).toBe(true);
    expect(result.current.pendentes).toEqual([]);
    expect(result.current.resolucao).toBeNull();
    expect(result.current.count).toBe(0);
    await act(async () => soltar(dto));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.resolucao).toBe(dto);
    expect(result.current.count).toBe(2);
    expect(result.current.pendentes).toEqual([
      { id: "7", titulo: "Termo sete" },
      { id: "8", titulo: "Termo" },
    ]);
    expect(Object.keys(result.current).sort()).toEqual([
      "count",
      "isLoading",
      "pendentes",
      "resolucao",
    ]);
  });

  it("com exigirFilaVinculo falso guarda a resolucao mas nao lista pendentes", async () => {
    const dto = { faltantes: [{ termoId: "a", titulo: "A" }] };
    termosApi.resolver.mockResolvedValue(dto);
    const { result } = renderHook(() =>
      useTermosPendentes("p1", { exigirFilaVinculo: false }),
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.resolucao).toBe(dto);
    expect(result.current.pendentes).toEqual([]);
    expect(result.current.count).toBe(0);
  });

  it("resposta que nao e objeto vira resolucao vazia", async () => {
    termosApi.resolver.mockResolvedValue(null);
    const a = renderHook(() => useTermosPendentes("p1"));
    await waitFor(() => expect(a.result.current.isLoading).toBe(false));
    expect(a.result.current.resolucao).toEqual({});
    expect(a.result.current.pendentes).toEqual([]);

    termosApi.resolver.mockResolvedValue("texto");
    const b = renderHook(() => useTermosPendentes("p1"));
    await waitFor(() => expect(b.result.current.isLoading).toBe(false));
    expect(b.result.current.resolucao).toEqual({});
  });

  it("falha do servidor zera tudo e termina o carregamento", async () => {
    termosApi.resolver.mockRejectedValue(new Error("caiu"));
    const { result } = renderHook(() => useTermosPendentes("p1"));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.pendentes).toEqual([]);
    expect(result.current.resolucao).toBeNull();
    expect(result.current.count).toBe(0);
  });

  it("sem paciente nao chama e deixa a resolucao nula", async () => {
    const { result } = renderHook(() => useTermosPendentes(undefined));
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(termosApi.resolver).not.toHaveBeenCalled();
    expect(result.current.resolucao).toBeNull();
    expect(result.current.pendentes).toEqual([]);
  });

  it("refaz o pedido por paciente, catalogo, atendimento, chave de rebusca ou fila; lista nova igual nao refaz", async () => {
    termosApi.resolver.mockResolvedValue({ faltantes: [] });
    const { result, rerender } = renderHook(
      (p) => useTermosPendentes(p.pac, p.opt),
      {
        initialProps: { pac: "p1", opt: { catalogoIds: ["c1"] } },
      },
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(termosApi.resolver).toHaveBeenCalledTimes(1);

    rerender({ pac: "p1", opt: { catalogoIds: ["c1"] } });
    expect(termosApi.resolver).toHaveBeenCalledTimes(1);

    const passos = [
      { pac: "p2", opt: { catalogoIds: ["c1"] } },
      { pac: "p2", opt: { catalogoIds: ["c1", "c2"] } },
      { pac: "p2", opt: { catalogoIds: ["c1", "c2"], chaveRebusca: 1 } },
      {
        pac: "p2",
        opt: { catalogoIds: ["c1", "c2"], chaveRebusca: 1, atendimentoId: "a" },
      },
      {
        pac: "p2",
        opt: {
          catalogoIds: ["c1", "c2"],
          chaveRebusca: 1,
          atendimentoId: "a",
          exigirFilaVinculo: false,
        },
      },
    ];
    let esperado = 1;
    for (const p of passos) {
      rerender(p);
      esperado += 1;
      await waitFor(() =>
        expect(termosApi.resolver).toHaveBeenCalledTimes(esperado),
      );
    }
  });

  it("resposta atrasada de um paciente antigo nao sobrescreve o atual", async () => {
    let soltarA;
    termosApi.resolver
      .mockReturnValueOnce(new Promise((r) => (soltarA = r)))
      .mockResolvedValueOnce({
        faltantes: [{ termoId: "novo", titulo: "Novo" }],
      });
    const { result, rerender } = renderHook((p) => useTermosPendentes(p), {
      initialProps: "A",
    });
    rerender("B");
    await waitFor(() => expect(result.current.count).toBe(1));
    await act(async () =>
      soltarA({ faltantes: [{ termoId: "velho", titulo: "Velho" }] }),
    );
    expect(result.current.pendentes).toEqual([{ id: "novo", titulo: "Novo" }]);
  });

  it("trocar para sem paciente limpa a lista", async () => {
    termosApi.resolver.mockResolvedValue({
      faltantes: [{ termoId: "x", titulo: "X" }],
    });
    const { result, rerender } = renderHook((p) => useTermosPendentes(p), {
      initialProps: "A",
    });
    await waitFor(() => expect(result.current.count).toBe(1));
    rerender(null);
    await waitFor(() => expect(result.current.count).toBe(0));
    expect(result.current.resolucao).toBeNull();
  });
});
