import { describe, expect, it } from "vitest";
import { ConsultaProcedimentoFlow } from "./ConsultaProcedimentoFlow.jsx";

describe("rede · fluxo do procedimento", () => {
  it("o fluxo é uma função", () => {
    expect(typeof ConsultaProcedimentoFlow).toBe("function");
  });
});
