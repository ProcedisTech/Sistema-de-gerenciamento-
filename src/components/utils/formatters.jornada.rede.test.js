import { afterEach, describe, expect, it, vi } from "vitest";
import { generateJourneyId } from "./formatters";

describe("rede: generateJourneyId", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it.each([
    [
      "estoura",
      () => {
        throw new Error("x");
      },
    ],
    ["devolve null", () => null],
    ["devolve undefined", () => undefined],
  ])("randomUUID que %s cai na reserva", (_, randomUUID) => {
    vi.spyOn(Date, "now").mockReturnValue(42);
    vi.stubGlobal("crypto", { randomUUID });
    expect(generateJourneyId()).toBe("journey_42");
  });

  it("chama randomUUID com o crypto como this", () => {
    vi.stubGlobal("crypto", {
      marca: "m",
      randomUUID() {
        return this.marca;
      },
    });
    expect(generateJourneyId()).toBe("m");
  });
});
