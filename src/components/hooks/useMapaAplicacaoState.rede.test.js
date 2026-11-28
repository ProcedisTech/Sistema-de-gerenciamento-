import { renderHook, act } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useMapaAplicacaoState } from "./useMapaAplicacaoState.js";

describe("rede · estado do mapa", () => {
  it("sem retrato a restauração zera o mapa", () => {
    const { result } = renderHook(() => useMapaAplicacaoState());
    act(() => {
      result.current.restoreSnapshot({
        fotosPorVista: { frente: "foto" },
        pontosPorVista: { frente: [{ id: "p" }] },
        fotoGaleriaIdPorVista: { frente: "g1" },
        dirtyVistas: ["frente"],
      });
    });
    act(() => {
      result.current.restoreSnapshot(null);
    });
    expect(result.current.fotosPorVista).toEqual({});
    expect(result.current.pontosPorVista).toEqual({});
    expect(result.current.fotoGaleriaIdPorVista).toEqual({});
  });

  it("com retrato devolve fotos, pontos, galeria e vistas sujas", () => {
    const { result } = renderHook(() => useMapaAplicacaoState());
    act(() => {
      result.current.restoreSnapshot({
        fotosPorVista: { frente: "foto" },
        pontosPorVista: { frente: [{ id: "p" }] },
        fotoGaleriaIdPorVista: { frente: "g1" },
        dirtyVistas: ["frente"],
      });
    });
    expect(result.current.fotosPorVista).toEqual({ frente: "foto" });
    expect(result.current.pontosPorVista.frente).toHaveLength(1);
    expect(result.current.fotoGaleriaIdPorVista).toEqual({ frente: "g1" });
    expect(result.current.getDirtyVistas()).toEqual(["frente"]);
  });
});
