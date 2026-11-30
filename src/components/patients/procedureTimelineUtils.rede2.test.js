import { describe, expect, it } from "vitest";
import { flattenNestedTimelineRoots } from "./procedureTimelineUtils.js";

const par = (r) => r.map((x) => [x.proc.id, x.depth]);

describe("rede · achatar a floresta da linha do tempo", () => {
  it("vazio, nulo e indefinido devolvem lista vazia", () => {
    expect(flattenNestedTimelineRoots([])).toEqual([]);
    expect(flattenNestedTimelineRoots(null)).toEqual([]);
    expect(flattenNestedTimelineRoots(undefined)).toEqual([]);
  });

  it("raiz sem retorno vira um item de profundidade 0, com o mesmo objeto", () => {
    const a = { id: "a", retornos: [] };
    const out = flattenNestedTimelineRoots([a]);
    expect(par(out)).toEqual([["a", 0]]);
    expect(out[0].proc).toBe(a);
  });

  it("percorre em profundidade: pai, filhos e netos antes da próxima raiz", () => {
    const out = flattenNestedTimelineRoots([
      {
        id: "a",
        retornos: [
          { id: "b", retornos: [{ id: "c", retornos: [] }] },
          { id: "d", retornos: [] },
        ],
      },
      { id: "e" },
    ]);
    expect(par(out)).toEqual([
      ["a", 0],
      ["b", 1],
      ["c", 2],
      ["d", 1],
      ["e", 0],
    ]);
  });

  it("retornos ausentes ou nulos não quebram", () => {
    const out = flattenNestedTimelineRoots([
      { id: "a", retornos: undefined },
      { id: "b", retornos: null },
    ]);
    expect(par(out)).toEqual([
      ["a", 0],
      ["b", 0],
    ]);
  });
});
