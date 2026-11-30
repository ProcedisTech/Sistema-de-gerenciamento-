import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import * as m from "./orientacoesJourney.js";

const sha1 = (lista) =>
  createHash("sha1").update(JSON.stringify(lista)).digest("hex");

// Texto de tela: so contagem e impressao digital (sha1 do JSON), nunca o texto.
const CATALOGO = [
  ["PREENCHIMENTO_ORIENTACOES", 8, "8f8e7208c6c4ae7090c126f9bca58e03548102f9"],
  ["TOXINA_ORIENTACOES", 7, "fac7eb0b162e7ba609a811778330c48a779b771c"],
  ["BIOESTIMULADOR_ORIENTACOES", 6, "9b32ca97080f86e102496f4f75524bd4ba46bbf9"],
  ["FIOS_ORIENTACOES", 6, "278a8a3ea57fca20ecfdb781da8aaad4112be21a"],
  ["PEELING_LASER_ORIENTACOES", 6, "111ba42137949a709b13408438c8a1b764cb16a3"],
  ["DEFAULT_ORIENTACOES", 6, "ec37dacd6dde4838554710d0923839db41c0185c"],
];

describe("orientacoesJourney rede - listas de orientacao", () => {
  it.each(CATALOGO)("%s: contagem e impressao digital", (nome, qtd, hash) => {
    const lista = m[nome];
    expect(Array.isArray(lista)).toBe(true);
    expect(lista).toHaveLength(qtd);
    expect(lista.every((x) => typeof x === "string" && x.length > 0)).toBe(
      true,
    );
    expect(sha1(lista)).toBe(hash);
  });
  it("exporta exatamente estes nomes", () => {
    expect(Object.keys(m).sort()).toEqual(
      [
        "newOrientacaoId",
        "normalizeOrientacoesTemplateResponse",
        "orientacoesTemplateSignature",
        "normalizeWaPhoneDigits",
        "PREENCHIMENTO_ORIENTACOES",
        "TOXINA_ORIENTACOES",
        "BIOESTIMULADOR_ORIENTACOES",
        "FIOS_ORIENTACOES",
        "PEELING_LASER_ORIENTACOES",
        "DEFAULT_ORIENTACOES",
        "getPresetOrientacoesByProcedimento",
      ].sort(),
    );
  });
});

describe("orientacoesJourney rede - escolha do preset", () => {
  const casos = [
    ["preenchimento", "PREENCHIMENTO_ORIENTACOES"],
    ["Hialuronico", "PREENCHIMENTO_ORIENTACOES"],
    ["Ácido Hialurônico", "PREENCHIMENTO_ORIENTACOES"],
    ["Labial", "PREENCHIMENTO_ORIENTACOES"],
    ["Malar", "PREENCHIMENTO_ORIENTACOES"],
    ["Mandíbula", "PREENCHIMENTO_ORIENTACOES"],
    ["Olheira", "PREENCHIMENTO_ORIENTACOES"],
    ["Rinomodelacao", "PREENCHIMENTO_ORIENTACOES"],
    ["mento", "PREENCHIMENTO_ORIENTACOES"],
    ["Mento e queixo", "PREENCHIMENTO_ORIENTACOES"],
    ["momento", "DEFAULT_ORIENTACOES"],
    ["segmento", "DEFAULT_ORIENTACOES"],
    ["toxina", "TOXINA_ORIENTACOES"],
    ["Botulinica", "TOXINA_ORIENTACOES"],
    ["Botox", "TOXINA_ORIENTACOES"],
    ["Dysport", "TOXINA_ORIENTACOES"],
    ["Xeomin", "TOXINA_ORIENTACOES"],
    ["Botulift", "TOXINA_ORIENTACOES"],
    ["Sculptra", "BIOESTIMULADOR_ORIENTACOES"],
    ["Radiesse", "BIOESTIMULADOR_ORIENTACOES"],
    ["Elleva", "BIOESTIMULADOR_ORIENTACOES"],
    ["Harmonyca", "BIOESTIMULADOR_ORIENTACOES"],
    ["Hidroxiapatita", "BIOESTIMULADOR_ORIENTACOES"],
    ["Poli-L-lactico", "BIOESTIMULADOR_ORIENTACOES"],
    ["PLLA", "BIOESTIMULADOR_ORIENTACOES"],
    ["Bioestimulador", "BIOESTIMULADOR_ORIENTACOES"],
    ["fio", "FIOS_ORIENTACOES"],
    ["PDO", "FIOS_ORIENTACOES"],
    ["Sustentacao", "FIOS_ORIENTACOES"],
    ["Peeling", "PEELING_LASER_ORIENTACOES"],
    ["Laser", "PEELING_LASER_ORIENTACOES"],
    ["Microagulhamento", "PEELING_LASER_ORIENTACOES"],
    ["Lavieen", "PEELING_LASER_ORIENTACOES"],
    ["IPL", "PEELING_LASER_ORIENTACOES"],
    ["consulta", "DEFAULT_ORIENTACOES"],
  ];
  it.each(casos)("%s", (entrada, lista) => {
    expect(m.getPresetOrientacoesByProcedimento(entrada)).toBe(m[lista]);
  });
  it("lista de nomes: junta tudo; a ordem do catalogo decide (preenchimento antes de toxina)", () => {
    expect(m.getPresetOrientacoesByProcedimento(["consulta", "Botox"])).toBe(
      m.TOXINA_ORIENTACOES,
    );
    expect(m.getPresetOrientacoesByProcedimento(["Botox", "Labial"])).toBe(
      m.PREENCHIMENTO_ORIENTACOES,
    );
    expect(m.getPresetOrientacoesByProcedimento(["Laser", "Toxina"])).toBe(
      m.TOXINA_ORIENTACOES,
    );
  });
  it("vazio, nulo e sem argumento caem no padrao", () => {
    expect(m.getPresetOrientacoesByProcedimento()).toBe(m.DEFAULT_ORIENTACOES);
    expect(m.getPresetOrientacoesByProcedimento([])).toBe(
      m.DEFAULT_ORIENTACOES,
    );
    expect(m.getPresetOrientacoesByProcedimento([null, "  ", undefined])).toBe(
      m.DEFAULT_ORIENTACOES,
    );
    expect(m.getPresetOrientacoesByProcedimento(null)).toBe(
      m.DEFAULT_ORIENTACOES,
    );
    expect(m.getPresetOrientacoesByProcedimento("")).toBe(
      m.DEFAULT_ORIENTACOES,
    );
  });
});

describe("orientacoesJourney rede - funcoes de apoio", () => {
  it("newOrientacaoId devolve ids distintos", () => {
    const a = m.newOrientacaoId();
    expect(typeof a).toBe("string");
    expect(a).not.toBe(m.newOrientacaoId());
  });
  it("normalizeOrientacoesTemplateResponse", () => {
    expect(m.normalizeOrientacoesTemplateResponse(null)).toEqual([]);
    expect(m.normalizeOrientacoesTemplateResponse({})).toEqual([]);
    const lista = m.normalizeOrientacoesTemplateResponse([
      { descricao: " A ", ordem: 5, checado: 1 },
      { texto: "B" },
      { nome: "C", ordem: "x" },
      { descricao: "  " },
      {},
    ]);
    expect(lista.map(({ id: _id, ...r }) => r)).toEqual([
      { descricao: "A", ordem: 5, checado: true },
      { descricao: "B", ordem: 1, checado: false },
      { descricao: "C", ordem: 2, checado: false },
    ]);
    expect(new Set(lista.map((x) => x.id)).size).toBe(3);
    for (const chave of ["itens", "items", "orientacoes"]) {
      expect(
        m.normalizeOrientacoesTemplateResponse({
          [chave]: [{ descricao: "Z" }],
        })[0].descricao,
      ).toBe("Z");
    }
  });
  it("orientacoesTemplateSignature", () => {
    expect(m.orientacoesTemplateSignature(null)).toBe("");
    expect(m.orientacoesTemplateSignature([])).toBe("");
    expect(
      m.orientacoesTemplateSignature([
        { descricao: " B ", ordem: 1, checado: true },
        { descricao: "a", ordem: 1 },
        { descricao: "", ordem: 0 },
        { descricao: "Z" },
      ]),
    ).toBe("1:a|1:b|3:z");
  });
  it("normalizeWaPhoneDigits", () => {
    expect(m.normalizeWaPhoneDigits(null)).toBe("");
    expect(m.normalizeWaPhoneDigits("(11) 99999-0000")).toBe("5511999990000");
    expect(m.normalizeWaPhoneDigits("+55 11 99999-0000")).toBe("5511999990000");
    expect(m.normalizeWaPhoneDigits("abc")).toBe("");
  });
});
