import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import {
  EMPTY_RESUMO,
  clearResumoClinicoCache,
  useAlertasClinicos,
} from "./useAlertasClinicos.js";

vi.mock("../services/api", () => ({
  perfilClinicoApi: { resumo: vi.fn() },
}));

import { perfilClinicoApi } from "../services/api";

const dto = (vigenteEm) => ({ temVigente: true, vigenteEm });

function adiado() {
  let resolver;
  let rejeitar;
  const promessa = new Promise((ok, falha) => {
    resolver = ok;
    rejeitar = falha;
  });
  return { promessa, resolver, rejeitar };
}

const montar = (inicial) =>
  renderHook(({ id, refreshKey }) => useAlertasClinicos(id, { refreshKey }), {
    initialProps: inicial,
  });

describe("rede: efeito de useAlertasClinicos", () => {
  beforeEach(() => {
    clearResumoClinicoCache();
    perfilClinicoApi.resumo.mockReset();
  });

  // card 09: sem paciente o resumo do anterior nao fica (o estado tem dono)
  it("perder o paciente nao busca e nao mantem o resumo do anterior", async () => {
    perfilClinicoApi.resumo.mockResolvedValue(dto("v1"));
    const h = montar({ id: "a" });
    await waitFor(() => expect(h.result.current.vigenteEm).toBe("v1"));
    h.rerender({ id: null });
    await act(async () => {});
    expect(h.result.current.vigenteEm).toBeNull();
    expect(h.result.current.isLoading).toBe(false);
    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(1);
  });

  it("perder o paciente durante a busca encerra o loading", () => {
    perfilClinicoApi.resumo.mockReturnValue(new Promise(() => {}));
    const h = montar({ id: "a" });
    expect(h.result.current.isLoading).toBe(true);
    h.rerender({ id: null });
    expect(h.result.current.isLoading).toBe(false);
  });

  it("so rebusca quando muda o paciente ou o refreshKey", async () => {
    perfilClinicoApi.resumo.mockResolvedValue(dto("v1"));
    const h = montar({ id: "a" });
    await waitFor(() => expect(h.result.current.isLoading).toBe(false));
    h.rerender({ id: "a" });
    await act(async () => {});
    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(1);
    h.rerender({ id: "a", refreshKey: 1 });
    await act(async () => {});
    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(2);
    h.rerender({ id: "b", refreshKey: 1 });
    await act(async () => {});
    expect(perfilClinicoApi.resumo).toHaveBeenLastCalledWith("b");
    expect(perfilClinicoApi.resumo).toHaveBeenCalledTimes(3);
  });

  it("resposta atrasada do paciente anterior nao entra na tela nem no cache", async () => {
    const velho = adiado();
    const novo = adiado();
    perfilClinicoApi.resumo
      .mockReturnValueOnce(velho.promessa)
      .mockReturnValueOnce(novo.promessa);
    const h = montar({ id: "a" });
    h.rerender({ id: "b" });
    await act(async () => velho.resolver(dto("velho")));
    expect(h.result.current.vigenteEm).toBeNull();
    expect(h.result.current.isLoading).toBe(true);
    await act(async () => novo.resolver(dto("novo")));
    expect(h.result.current.vigenteEm).toBe("novo");
    expect(h.result.current.isLoading).toBe(false);
    perfilClinicoApi.resumo.mockReturnValue(new Promise(() => {}));
    expect(montar({ id: "a" }).result.current.isLoading).toBe(true);
  });

  it("falha atrasada do paciente anterior nao apaga o atual", async () => {
    const velho = adiado();
    perfilClinicoApi.resumo
      .mockReturnValueOnce(velho.promessa)
      .mockResolvedValueOnce(dto("novo"));
    const h = montar({ id: "a" });
    h.rerender({ id: "b" });
    await waitFor(() => expect(h.result.current.vigenteEm).toBe("novo"));
    await act(async () => velho.rejeitar(new Error("x")));
    expect(h.result.current.vigenteEm).toBe("novo");
  });

  it("falha sem cache apaga o resumo do paciente anterior", async () => {
    perfilClinicoApi.resumo
      .mockResolvedValueOnce(dto("v1"))
      .mockRejectedValueOnce(new Error("x"));
    const h = montar({ id: "a" });
    await waitFor(() => expect(h.result.current.vigenteEm).toBe("v1"));
    h.rerender({ id: "b" });
    await waitFor(() => expect(h.result.current.isLoading).toBe(false));
    expect(h.result.current.resumo).toEqual(EMPTY_RESUMO);
  });

  it("trocar para paciente em cache mostra na hora", async () => {
    perfilClinicoApi.resumo
      .mockResolvedValueOnce(dto("va"))
      .mockResolvedValueOnce(dto("vb"));
    const h = montar({ id: "a" });
    await waitFor(() => expect(h.result.current.vigenteEm).toBe("va"));
    h.rerender({ id: "b" });
    await waitFor(() => expect(h.result.current.vigenteEm).toBe("vb"));
    perfilClinicoApi.resumo.mockReturnValue(new Promise(() => {}));
    h.rerender({ id: "a" });
    expect(h.result.current.vigenteEm).toBe("va");
    expect(h.result.current.isLoading).toBe(false);
  });
});
