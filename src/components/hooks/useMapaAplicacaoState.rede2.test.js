import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useMapaAplicacaoState } from "./useMapaAplicacaoState.js";

const retrato = {
  fotosPorVista: { a: 1 },
  pontosPorVista: { a: [1] },
  fotoGaleriaIdPorVista: { a: "g" },
  dirtyVistas: ["a", "b"],
};

describe("rede2 - restoreSnapshot", () => {
  it("expoe restoreSnapshot e devolve undefined", () => {
    const { result } = renderHook(() => useMapaAplicacaoState());
    expect(typeof result.current.restoreSnapshot).toBe("function");
    let ret = "x";
    act(() => {
      ret = result.current.restoreSnapshot(retrato);
    });
    expect(ret).toBeUndefined();
  });

  it("retrato completo: mesmas referencias e snapshot de volta igual", () => {
    const { result } = renderHook(() => useMapaAplicacaoState());
    act(() => result.current.restoreSnapshot(retrato));
    expect(result.current.fotosPorVista).toBe(retrato.fotosPorVista);
    expect(result.current.pontosPorVista).toBe(retrato.pontosPorVista);
    expect(result.current.getSnapshotForPersist()).toEqual(retrato);
  });

  it("retrato parcial completa o que falta com vazio", () => {
    const { result } = renderHook(() => useMapaAplicacaoState());
    act(() => result.current.restoreSnapshot({ pontosPorVista: { x: [1] } }));
    expect(result.current.fotosPorVista).toEqual({});
    expect(result.current.pontosPorVista).toEqual({ x: [1] });
    expect(result.current.fotoGaleriaIdPorVista).toEqual({});
    expect(result.current.getDirtyVistas()).toEqual([]);
  });

  it("retrato nulo ou indefinido zera tudo, inclusive vistas sujas e a vista atual", () => {
    for (const vazio of [null, undefined]) {
      const { result } = renderHook(() => useMapaAplicacaoState());
      act(() => {
        result.current.setVistaAtual("lateral");
        result.current.restoreSnapshot(retrato);
      });
      act(() => result.current.restoreSnapshot(vazio));
      expect(result.current.vistaAtual).toBe("frontal");
      expect(result.current.getDirtyVistas()).toEqual([]);
      expect(result.current.getSnapshotForPersist()).toEqual({
        fotosPorVista: {},
        pontosPorVista: {},
        fotoGaleriaIdPorVista: {},
        dirtyVistas: [],
      });
    }
  });

  it("retrato nulo esquece as hidratacoes; retrato valido nao mexe nelas nem na vista", () => {
    const { result } = renderHook(() => useMapaAplicacaoState());
    act(() => {
      result.current.setVistaAtual("lateral");
      result.current.markHydratedFromServer("pf1");
    });
    act(() => result.current.restoreSnapshot({}));
    expect(result.current.vistaAtual).toBe("lateral");
    expect(result.current.shouldHydrateFromServer("pf1")).toBe(false);
    act(() => result.current.restoreSnapshot(null));
    expect(result.current.shouldHydrateFromServer("pf1")).toBe(true);
  });
});
