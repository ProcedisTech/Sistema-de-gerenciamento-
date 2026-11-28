import { describe, expect, it } from "vitest";
import { nestProcedimentosTimeline } from "./procedureTimelineUtils.js";

describe("rede · linha do tempo", () => {
  it("lista vazia devolve lista vazia", () => {
    expect(nestProcedimentosTimeline([])).toEqual([]);
  });

  it("um procedimento sem retorno continua uma raiz", () => {
    const raizes = nestProcedimentosTimeline([
      { id: "p1", procedimentoNome: "Toxina", retornos: [] },
    ]);
    expect(raizes).toHaveLength(1);
    expect(raizes[0].id).toBe("p1");
    expect(raizes[0].procedimentoNome).toBe("Toxina");
  });
});
