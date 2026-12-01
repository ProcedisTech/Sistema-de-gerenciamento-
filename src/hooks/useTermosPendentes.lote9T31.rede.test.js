import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { useTermosPendentes } from "./useTermosPendentes.js";

vi.mock("../services/api", () => ({
  termosApi: { resolver: vi.fn() },
}));

import { termosApi } from "../services/api";

const comFalta = (id) => ({ faltantes: [{ termoId: id, titulo: id }] });

function adiado() {
  let resolver;
  let recusar;
  const promessa = new Promise((ok, falha) => {
    resolver = ok;
    recusar = falha;
  });
  return { promessa, resolver, recusar };
}

function montar() {
  return renderHook((p) => useTermosPendentes(p), { initialProps: "A" });
}

describe("useTermosPendentes: nova busca", () => {
  beforeEach(() => {
    termosApi.resolver.mockReset();
  });

  it("volta a carregar, mantendo o anterior ate a resposta nova", async () => {
    const dto = comFalta("a");
    const segundo = adiado();
    termosApi.resolver
      .mockResolvedValueOnce(dto)
      .mockReturnValueOnce(segundo.promessa);
    const { result, rerender } = montar();
    await waitFor(() => expect(result.current.count).toBe(1));
    rerender("B");
    expect(result.current.isLoading).toBe(true);
    expect(result.current.resolucao).toBe(dto);
    expect(result.current.count).toBe(1);
    await act(async () => segundo.resolver(comFalta("b")));
    expect(result.current.isLoading).toBe(false);
    expect(result.current.pendentes).toEqual([{ id: "b", titulo: "b" }]);
  });

  it("falha depois de um sucesso limpa lista e resolucao", async () => {
    termosApi.resolver
      .mockResolvedValueOnce(comFalta("a"))
      .mockRejectedValueOnce(new Error("caiu"));
    const { result, rerender } = montar();
    await waitFor(() => expect(result.current.count).toBe(1));
    rerender("B");
    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.count).toBe(0);
    expect(result.current.resolucao).toBeNull();
  });

  it("sucesso atrasado do antigo nao encerra o carregamento do atual", async () => {
    const velho = adiado();
    const novo = adiado();
    termosApi.resolver
      .mockReturnValueOnce(velho.promessa)
      .mockReturnValueOnce(novo.promessa);
    const { result, rerender } = montar();
    rerender("B");
    await act(async () => velho.resolver(comFalta("velho")));
    expect(result.current.isLoading).toBe(true);
    expect(result.current.resolucao).toBeNull();
    expect(result.current.count).toBe(0);
  });

  it("falha atrasada do antigo nao limpa o resultado do atual", async () => {
    const velho = adiado();
    const dto = comFalta("novo");
    termosApi.resolver
      .mockReturnValueOnce(velho.promessa)
      .mockResolvedValueOnce(dto);
    const { result, rerender } = montar();
    rerender("B");
    await waitFor(() => expect(result.current.count).toBe(1));
    await act(async () => velho.recusar(new Error("caiu")));
    expect(result.current.resolucao).toBe(dto);
    expect(result.current.count).toBe(1);
  });
});
