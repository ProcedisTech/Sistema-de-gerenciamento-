import { describe, expect, it } from "vitest";
import * as jornada from "./orientacoesJourney.js";

const buscar = jornada.getPresetOrientacoesByProcedimento;

// [nome da lista exportada, quantidade de cuidados, entradas que levam a ela]
const FAMILIAS = {
  preenchimento: [
    "PREENCHIMENTO_ORIENTACOES",
    8,
    ["Ácido Hialurônico nos lábios (labial)", "Projeção de MENTO"],
  ],
  toxina: ["TOXINA_ORIENTACOES", 7, ["TOXINA botulínica", "Botox na testa"]],
  bioestimulador: [
    "BIOESTIMULADOR_ORIENTACOES",
    6,
    [["Sculptra"], "Radiesse corporal"],
  ],
  fios: ["FIOS_ORIENTACOES", 6, ["Fio PDO liso"]],
  superficie: ["PEELING_LASER_ORIENTACOES", 6, ["Peeling químico"]],
  geral: [
    "DEFAULT_ORIENTACOES",
    6,
    ["Consulta inicial", [], undefined, "um momento de avaliação"],
  ],
};

function esperarFamilia(familia) {
  const [exportado, total, entradas] = FAMILIAS[familia];
  expect(jornada[exportado]).toHaveLength(total);
  for (const entrada of entradas) {
    expect(buscar(entrada), String(entrada)).toBe(jornada[exportado]);
  }
}

describe("catálogo de cuidados por procedimento", () => {
  it("preenchedor e queixo recebem os oito cuidados de preenchimento", () => {
    esperarFamilia("preenchimento");
  });

  it("toxina e marca comercial recebem os sete cuidados próprios", () => {
    esperarFamilia("toxina");
  });

  it("bioestimulador, fio e peeling têm listas separadas de seis itens", () => {
    esperarFamilia("bioestimulador");
    esperarFamilia("fios");
    esperarFamilia("superficie");
  });

  it("sem correspondência, vale a lista geral", () => {
    esperarFamilia("geral");
  });
});

describe("apoios da jornada de orientações", () => {
  it("telefone ganha o DDI uma única vez", () => {
    const entradas = [undefined, "(21) 888-7", "+55 21 8887"];
    expect(entradas.map(jornada.normalizeWaPhoneDigits)).toEqual([
      "",
      "55218887",
      "55218887",
    ]);
  });

  it("modelo ausente vira lista vazia e cada identificador tem conteúdo", () => {
    expect(jornada.normalizeOrientacoesTemplateResponse(null)).toEqual([]);
    expect(jornada.newOrientacaoId()).toMatch(/\S/);
  });
});
