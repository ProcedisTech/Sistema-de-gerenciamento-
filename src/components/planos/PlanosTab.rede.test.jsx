import { describe, expect, it } from "vitest";
import { PlanosTab } from "./PlanosTab.jsx";
import { PastaAtendimentosAvulsos } from "./PastaAtendimentosAvulsos.jsx";

describe("rede · planos e avulsos", () => {
  it("a aba e a pasta são funções", () => {
    expect(PlanosTab).toBeTruthy();
    expect(PastaAtendimentosAvulsos).toBeTruthy();
  });
});
