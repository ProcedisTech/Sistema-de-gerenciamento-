import { describe, expect, it } from "vitest";
import * as barril from "./index.js";
import * as formatadores from "./formatters.js";

describe("barril utils/index", () => {
  it("reexporta os mesmos valores do modulo de formatadores", () => {
    const nomes = Object.keys(barril);
    expect(nomes).toHaveLength(27);
    for (const nome of nomes) {
      expect(barril[nome]).toBe(formatadores[nome]);
    }
  });
});
