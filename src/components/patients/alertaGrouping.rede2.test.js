import { describe, expect, it } from "vitest";
import { buildGroupedChips } from "./alertaGrouping.js";

const resumo = (alertas, anamnese) =>
  buildGroupedChips(alertas, anamnese).map((g) => [
    g.secao,
    g.label,
    g.color,
    g.items,
  ]);

describe("rede2 - agrupamento de alertas", () => {
  const alertas = [
    { key: "a", secao: "alergiasPrincipioAtivo", valor: "Dip", titulo: "T" },
    { key: "b", secao: "antecedentes", valor: "", titulo: "Tit" },
    { key: "c", secao: "xyz", valor: "Qq", titulo: "T" },
    { key: "d", valor: null, titulo: "SemSecao" },
    { key: "e", secao: "alergias", valor: "X" },
    { key: "f", secao: "alergias", valor: "Y" },
  ];

  it("ordem fixa, secao desconhecida cai em antecedentes, ordem de entrada preservada", () => {
    const r = resumo(alertas, [
      { key: "k", titulo: "", valor: "V" },
      { key: "k2", titulo: "T2", valor: "V2" },
    ]);
    expect(r.map((g) => g[0])).toEqual([
      "alergias",
      "alergiasPrincipioAtivo",
      "antecedentes",
      "anamnese",
    ]);
    expect(r.map((g) => g[1])).toEqual([
      "Alergia alimentar",
      "Alergia a princípio ativo",
      "Condição de saúde",
      "Declarado na anamnese",
    ]);
    expect(r.map((g) => g[2])).toEqual(["amber", "purple", "red", "red"]);
    expect(r[0][3]).toEqual([
      { key: "e", label: "X" },
      { key: "f", label: "Y" },
    ]);
    expect(r[2][3]).toEqual([
      { key: "b", label: "Tit" },
      { key: "c", label: "Qq" },
      { key: "d", label: "SemSecao" },
    ]);
    expect(r[3][3]).toEqual([
      { key: "k", label: "V" },
      { key: "k2", label: "T2" },
    ]);
  });

  it("anamnese prefere titulo, alerta comum prefere valor", () => {
    const r = resumo(
      [{ key: "m", secao: "medicamentos", valor: "V", titulo: "T" }],
      [{ key: "k", titulo: "T", valor: "V" }],
    );
    expect(r[0][3]).toEqual([{ key: "m", label: "V" }]);
    expect(r[1][3]).toEqual([{ key: "k", label: "T" }]);
  });

  it("so anamnese: unico grupo", () => {
    expect(resumo([], [{ key: "k", titulo: "T", valor: "V" }])).toEqual([
      ["anamnese", "Declarado na anamnese", "red", [{ key: "k", label: "T" }]],
    ]);
  });

  it("valor e titulo vazios geram rotulo vazio, grupo continua", () => {
    expect(
      resumo([{ key: "m", secao: "medicamentos", valor: "", titulo: "" }], []),
    ).toEqual([
      ["medicamentos", "Medicamento em uso", "blue", [{ key: "m", label: "" }]],
    ]);
  });

  it("cada grupo tem Icon e so itens com key e label", () => {
    const g = buildGroupedChips(alertas, []);
    for (const grupo of g) {
      expect(grupo.Icon).toBeTruthy();
      for (const item of grupo.items)
        expect(Object.keys(item).sort()).toEqual(["key", "label"]);
    }
  });

  it("nao altera as listas de entrada e duas chamadas dao o mesmo resultado", () => {
    const copia = JSON.stringify(alertas);
    const a = resumo(alertas, []);
    const b = resumo(alertas, []);
    expect(a).toEqual(b);
    expect(JSON.stringify(alertas)).toBe(copia);
  });

  it("entrada ausente lanca (contrato atual)", () => {
    expect(() => buildGroupedChips(undefined, undefined)).toThrow();
    expect(() => buildGroupedChips([], undefined)).toThrow();
  });
});
