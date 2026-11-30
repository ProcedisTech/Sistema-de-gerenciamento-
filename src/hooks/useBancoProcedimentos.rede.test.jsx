import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useBancoProcedimentos } from "./useBancoProcedimentos";

const api = vi.hoisted(() => ({
  cat: vi.fn(),
  vin: vi.fn(),
  ligar: vi.fn(),
  desligar: vi.fn(),
}));
const avisos = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
const org = vi.hoisted(() => ({ orgId: "org-1" }));

vi.mock("../services/api.js", () => ({
  catalogoApi: { listar: (...a) => api.cat(...a) },
  clinicaProcedimentoApi: {
    listar: (...a) => api.vin(...a),
    vincular: (...a) => api.ligar(...a),
    desvincular: (...a) => api.desligar(...a),
  },
  getApiErrorToastMessage: (e, reserva) => e?.message || reserva,
}));
vi.mock("../contexts/OrgContext.jsx", () => ({ useOrg: () => org }));
vi.mock("../contexts/useToast.js", () => ({
  useToast: () => ({ success: avisos.success, error: avisos.error }),
}));

const CAT = [
  {
    id: "p1",
    nomeProcedimento: "Botox",
    tipoCodigo: "F",
    tipoNome: "Facial",
    descricao: "d1",
    extra: 1,
  },
  { id: "p2", nome: "Peeling", tipoCodigo: "C", tipoNome: "Corporal" },
];
const VIN = [
  {
    id: "v1",
    procedimento: {
      id: "p1",
      nomeProcedimento: "Botox",
      tipoCodigo: "F",
      tipoNome: "Facial",
      descricao: "d1",
    },
  },
  { id: "v2" },
];

beforeEach(() => {
  org.orgId = "org-1";
  api.cat.mockReset().mockResolvedValue(CAT);
  api.vin.mockReset().mockResolvedValue(VIN);
  api.ligar.mockReset();
  api.desligar.mockReset().mockResolvedValue(undefined);
  avisos.success.mockReset();
  avisos.error.mockReset();
});

const pronto = async (h) =>
  waitFor(() => expect(h.result.current.loading).toBe(false));

describe("rede: useBancoProcedimentos", () => {
  it("campos do retorno e estado inicial", async () => {
    const h = renderHook(() => useBancoProcedimentos());
    expect(h.result.current.loading).toBe(true);
    expect(h.result.current.error).toBe("");
    expect(h.result.current.catalogo).toEqual([]);
    expect(h.result.current.vinculos).toEqual([]);
    expect(Object.keys(h.result.current).sort()).toEqual(KEYS);
    await pronto(h);
  });

  it("carrega catalogo e vinculos com os dois pedidos", async () => {
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    expect(api.cat).toHaveBeenCalledTimes(1);
    expect(api.vin).toHaveBeenCalledTimes(1);
    expect(h.result.current.error).toBe("");
    expect(h.result.current.catalogo).toEqual([
      {
        id: "p1",
        nome: "Botox",
        tipoCodigo: "F",
        tipoNome: "Facial",
        descricao: "d1",
      },
      { id: "p2", nome: "Peeling", tipoCodigo: "C", tipoNome: "Corporal" },
    ]);
    expect(h.result.current.vinculos).toEqual([
      {
        id: "v1",
        catalogoProcedimentoId: "p1",
        nome: "Botox",
        tipoCodigo: "F",
        tipoNome: "Facial",
        descricao: "d1",
      },
      { id: "v2" },
    ]);
  });

  it("vinculos nulos viram lista vazia", async () => {
    api.vin.mockResolvedValue(null);
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    expect(h.result.current.vinculos).toEqual([]);
  });

  it("falha ao carregar: erro com mensagem ou reserva, listas vazias", async () => {
    api.cat.mockRejectedValue(new Error("caiu"));
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    expect(h.result.current.error).toBe("caiu");
    expect(h.result.current.catalogo).toEqual([]);
    expect(h.result.current.vinculos).toEqual([]);
    api.vin.mockRejectedValue({});
    api.cat.mockResolvedValue(CAT);
    await act(async () => {
      await h.result.current.refetch();
    });
    expect(h.result.current.error).toBe(
      "Erro ao carregar dados do banco de procedimentos.",
    );
  });

  it("sem clinica nao pede nada", async () => {
    org.orgId = "";
    const h = renderHook(() => useBancoProcedimentos());
    await act(async () => {
      await h.result.current.refetch();
    });
    expect(api.cat).not.toHaveBeenCalled();
    expect(api.vin).not.toHaveBeenCalled();
    expect(h.result.current.loading).toBe(true);
  });

  it("refetch pede de novo", async () => {
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    await act(async () => {
      await h.result.current.refetch();
    });
    expect(api.cat).toHaveBeenCalledTimes(2);
    expect(api.vin).toHaveBeenCalledTimes(2);
  });

  it("vincular: provisorio, pedido, confirmacao e aviso", async () => {
    let solta;
    api.ligar.mockReturnValue(
      new Promise((r) => {
        solta = r;
      }),
    );
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    let p;
    act(() => {
      p = h.result.current.vincular("p2");
    });
    expect(api.ligar).toHaveBeenCalledWith("p2");
    expect(h.result.current.vinculos.at(-1)).toEqual({
      id: "prov-p2",
      catalogoProcedimentoId: "p2",
      nome: "Peeling",
      tipoCodigo: "C",
      tipoNome: "Corporal",
      provisorio: true,
    });
    await act(async () => {
      solta({ id: "v9", procedimento: { id: "p2", tipoNome: "Corp" } });
      await p;
    });
    expect(h.result.current.vinculos.at(-1)).toEqual({
      id: "v9",
      catalogoProcedimentoId: "p2",
      nome: "Peeling",
      tipoCodigo: "C",
      tipoNome: "Corp",
    });
    expect(h.result.current.vinculos).toHaveLength(3);
    expect(avisos.success).toHaveBeenCalledWith(
      "Procedimento vinculado com sucesso.",
    );
  });

  it("vincular com resposta vazia cai na falha e reverte", async () => {
    api.ligar.mockResolvedValue(undefined);
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    await act(async () => {
      await h.result.current.vincular("p1");
    });
    expect(h.result.current.vinculos.map((v) => v.id)).toEqual(["v1", "v2"]);
    expect(avisos.error).toHaveBeenCalledTimes(1);
    expect(avisos.success).not.toHaveBeenCalled();
  });

  it("vincular id desconhecido nao faz nada", async () => {
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    await act(async () => {
      await h.result.current.vincular("nada");
    });
    expect(api.ligar).not.toHaveBeenCalled();
    expect(h.result.current.vinculos).toHaveLength(2);
  });

  it("vincular com falha reverte e avisa (mensagem ou reserva)", async () => {
    api.ligar.mockRejectedValueOnce({});
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    await act(async () => {
      await h.result.current.vincular("p1");
    });
    expect(h.result.current.vinculos).toHaveLength(2);
    expect(avisos.error).toHaveBeenCalledWith("Erro ao vincular procedimento.");
    expect(avisos.success).not.toHaveBeenCalled();
  });

  it("desvincular: tira na hora, pede, avisa; falha devolve", async () => {
    const h = renderHook(() => useBancoProcedimentos());
    await pronto(h);
    await act(async () => {
      await h.result.current.desvincular("v1");
    });
    expect(api.desligar).toHaveBeenCalledWith("v1");
    expect(h.result.current.vinculos.map((v) => v.id)).toEqual(["v2"]);
    expect(avisos.success).toHaveBeenCalledWith(
      "Procedimento removido com sucesso.",
    );
    api.desligar.mockRejectedValueOnce({});
    await act(async () => {
      await h.result.current.desvincular("v2");
    });
    expect(h.result.current.vinculos.map((v) => v.id)).toEqual(["v2"]);
    expect(avisos.error).toHaveBeenCalledWith("Erro ao remover procedimento.");
  });
});
const KEYS = [
  "catalogo",
  "desvincular",
  "error",
  "loading",
  "refetch",
  "vincular",
  "vinculos",
];
