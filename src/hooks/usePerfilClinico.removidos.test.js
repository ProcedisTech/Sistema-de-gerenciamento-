import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";
import { usePerfilClinico } from "./usePerfilClinico.js";

vi.mock("../services/api", () => ({
  perfilClinicoApi: { get: vi.fn(), put: vi.fn() },
  catalogoClinicoApi: {
    tiposAntecedente: vi.fn(() => Promise.resolve([])),
    reacoesAdversas: vi.fn(() => Promise.resolve([])),
  },
  getApiErrorToastMessage: vi.fn(() => "erro"),
}));

import { perfilClinicoApi } from "../services/api";

const VAZIOS = {
  alergias: [],
  alergiasPrincipioAtivo: [],
  medicamentosEmUso: [],
  antecedentes: [],
};

async function montar() {
  perfilClinicoApi.get.mockResolvedValue({
    alergias: [{ id: "x1", codigo: "latex", nome: "Latex" }],
  });
  perfilClinicoApi.put.mockResolvedValue(null);
  const h = renderHook(() => usePerfilClinico("p1", "r1", "F"));
  await waitFor(() => expect(h.result.current.state.alergias).toHaveLength(1));
  return h;
}

const corpoDoPut = () => perfilClinicoApi.put.mock.calls[0][1];

describe("usePerfilClinico: removidos no PUT", () => {
  beforeEach(() => {
    perfilClinicoApi.get.mockReset();
    perfilClinicoApi.put.mockReset();
  });

  it("remover item manda o id em removidos da secao", async () => {
    const h = await montar();
    act(() => h.result.current.removeItem("alergias", "x1"));
    await act(() => h.result.current.save());
    expect(corpoDoPut().removidos).toEqual({ ...VAZIOS, alergias: ["x1"] });
  });

  it("remover e adicionar de volta nao manda o id", async () => {
    const h = await montar();
    const item = h.result.current.state.alergias[0];
    act(() => h.result.current.removeItem("alergias", "x1"));
    act(() => h.result.current.addItem("alergias", item));
    await act(() => h.result.current.save());
    expect(corpoDoPut().removidos).toEqual(VAZIOS);
  });

  it("salvar sem remover manda as 4 listas vazias", async () => {
    const h = await montar();
    await act(() => h.result.current.save());
    expect(corpoDoPut().removidos).toEqual(VAZIOS);
  });
});
