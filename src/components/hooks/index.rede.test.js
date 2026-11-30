import { describe, expect, it } from "vitest";
import * as indice from "./index.js";
import * as useAuthState from "./useAuthState";
import * as useJourneyState from "./useJourneyState";
import * as useMapaAplicacaoState from "./useMapaAplicacaoState";
import * as useMapeamentoFacialState from "./useMapeamentoFacialState";
import * as usePatientState from "./usePatientState";
import * as useProcedureCamera from "./useProcedureCamera";

const origem = {
  useAuthState,
  useJourneyState,
  useMapaAplicacaoState,
  useMapeamentoFacialState,
  usePatientState,
  useProcedureCamera,
};

describe("hooks/index (rede de nomes exportados)", () => {
  it("exporta exatamente o conjunto de nomes", () => {
    expect(Object.keys(indice).sort()).toEqual(Object.keys(origem).sort());
  });

  it.each(Object.keys(origem))("%s e o mesmo da origem", (nome) => {
    expect(typeof indice[nome]).toBe("function");
    expect(indice[nome]).toBe(origem[nome][nome]);
  });
});
