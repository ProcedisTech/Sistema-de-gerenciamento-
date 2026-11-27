import { afterEach, describe, expect, it, vi } from "vitest";
import { generateJourneyId, maskCPF } from "./formatters";

describe("formatters reescritos", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("mascara o CPF em 000.000.000-00", () => {
    expect(maskCPF("52998224725")).toBe("529.982.247-25");
  });

  it("sem UUID o identificador começa por journey_", () => {
    vi.stubGlobal("crypto", {});
    const id = generateJourneyId();
    expect(id.startsWith("journey_")).toBe(true);
    expect(id).not.toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });
});
