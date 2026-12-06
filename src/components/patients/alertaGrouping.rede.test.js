import { describe, expect, it } from "vitest";
import { buildGroupedChips } from "./alertaGrouping.js";

const camarao = {
  key: "alimentar-camarao",
  titulo: "Alergia alimentar",
  valor: "Camarao",
  secao: "alergias",
};

const dipirona = {
  key: "med-dipirona",
  titulo: "Medicamento em uso",
  valor: "Dipirona",
  secao: "medicamentos",
};

const queixa = {
  key: "anamnese-queixa",
  titulo: "Queixa",
  valor: "Queixa",
  origem: "anamnese",
};

describe("rede · agrupamento de alertas", () => {
  it("ordena Alimentar, Medicamento e Anamnese e omite grupo vazio", () => {
    const grupos = buildGroupedChips([dipirona, camarao], [queixa]);
    expect(grupos.map((grupo) => grupo.secao)).toEqual([
      "alergias",
      "medicamentos",
      "anamnese",
    ]);
    expect(grupos[0].items[0].label).toBe("Camarao");
    expect(grupos[1].items[0].label).toBe("Dipirona");
    expect(JSON.stringify(grupos[2])).toContain("Declarado na anamnese");
    expect(JSON.stringify(grupos[2])).toContain("Queixa");
  });

  it("grupo vazio sai da lista", () => {
    const grupos = buildGroupedChips([dipirona], []);
    expect(grupos).toHaveLength(1);
    expect(grupos[0].secao).toBe("medicamentos");
  });

  it("sem alertas devolve lista vazia", () => {
    expect(buildGroupedChips([], [])).toEqual([]);
  });
});
