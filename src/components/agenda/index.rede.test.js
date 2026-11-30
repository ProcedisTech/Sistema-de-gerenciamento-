import { describe, expect, it } from "vitest";
import * as barrel from "./index.js";
import { AgendaDashboard } from "./AgendaDashboard";

describe("agenda/index (rede)", () => {
  it("exporta exatamente o conjunto de nomes", () => {
    expect(Object.keys(barrel).sort()).toEqual(["AgendaDashboard"]);
  });

  it("cada nome e o mesmo valor do modulo de origem", () => {
    expect(barrel.AgendaDashboard).toBe(AgendaDashboard);
  });
});
