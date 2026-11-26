import { describe, expect, it } from "vitest";
import {
  formatDateBR,
  normalizeTermHtml,
  replaceTermVariables,
} from "./replaceTermVariables";

const ANA = { pac: { nome: "Ana" } };

describe("formatDateBR", () => {
  it("devolve vazio quando a data não vem", () => {
    expect(formatDateBR("")).toBe("");
    expect(formatDateBR(null)).toBe("");
  });

  it("vira dia/mês/ano quando começa por ano-mês-dia e preserva o que já está nesse formato", () => {
    expect(formatDateBR("2020-01-02")).toBe("02/01/2020");
    expect(formatDateBR("02/01/2020")).toBe("02/01/2020");
    expect(formatDateBR("amanha")).toBe("amanha");
  });
});

describe("replaceTermVariables", () => {
  it("devolve string vazia para entrada vazia ou nula", () => {
    expect(replaceTermVariables("", ANA)).toBe("");
    expect(replaceTermVariables(null, ANA)).toBe("");
  });

  it("troca o nome do paciente", () => {
    expect(replaceTermVariables("Oi [NOME DO PACIENTE]", ANA)).toBe("Oi Ana");
  });

  it("aceita o token com espaço, tag, espaço invisível ou entidade no lugar do colchete", () => {
    expect(replaceTermVariables("Oi [NOME  DO   PACIENTE]", ANA)).toBe(
      "Oi Ana",
    );
    expect(replaceTermVariables("Oi [NOME <em>DO</em> PACIENTE]", ANA)).toBe(
      "Oi Ana",
    );
    expect(replaceTermVariables("Oi [NO\u200bME DO PACIENTE]", ANA)).toBe(
      "Oi Ana",
    );
    expect(replaceTermVariables("Oi &#91;NOME DO PACIENTE&#93;", ANA)).toBe(
      "Oi Ana",
    );
  });

  it("preenche CPF, nascimento, telefone, clínica e profissional quando há valor", () => {
    const saida = replaceTermVariables(
      "[CPF DO PACIENTE]|[DATA DE NASCIMENTO DO PACIENTE]|[TELEFONE DO PACIENTE]|[NOME DA CLÍNICA]|[CNPJ DA CLÍNICA]|[NOME DO PROFISSIONAL]",
      {
        pac: { cpf: "1", dataNascimento: "2020-01-02", telefone: "9" },
        clinica: { nome: "Sol", cnpj: "00" },
        prof: { nome: "Dra Lua" },
      },
    );
    expect(saida).toBe("1|02/01/2020|9|Sol|00|Dra Lua");
  });

  it("mantém o token quando o valor não existe", () => {
    expect(replaceTermVariables("Doc [CPF DO PACIENTE]", { pac: {} })).toBe(
      "Doc [CPF DO PACIENTE]",
    );
  });

  it("sem RG, a menção ao documento some e o restante da frase fica", () => {
    expect(
      replaceTermVariables("portador do RG [RG DO PACIENTE] e residente", {
        pac: {},
      }),
    ).toBe("portador do residente");
  });

  it("sem nome de procedimento, o token vira a linha de sublinhados", () => {
    expect(replaceTermVariables("Procedimento [PROCEDIMENTO].", {})).toBe(
      `Procedimento ${"_".repeat(45)}.`,
    );
  });

  it("o nome do procedimento sai do texto, do objeto, do contexto ou da lista", () => {
    expect(
      replaceTermVariables("[PROCEDIMENTO]", { procedimento: "Toxina" }),
    ).toBe("Toxina");
    expect(
      replaceTermVariables("[NOME DO PROCEDIMENTO]", {
        procedimento: { nomeProcedimento: "Fio" },
      }),
    ).toBe("Fio");
    expect(
      replaceTermVariables("[TRATAMENTO]", { nomeProcedimento: "Peeling" }),
    ).toBe("Peeling");
    expect(
      replaceTermVariables("[DESCRIÇÃO DO PROCEDIMENTO]", {
        procedimentos: [{ nome: "Toxina" }, { procedimentoNome: "Laser" }],
      }),
    ).toBe("Toxina, Laser");
  });
});

describe("normalizeTermHtml", () => {
  it("junta hífen de quebra, pedaço de palavra, pontuação órfã e linha que segue em minúscula", () => {
    expect(normalizeTermHtml("respon-\nsavel")).toBe("responsavel");
    expect(normalizeTermHtml("san\ngramento")).toBe("sangramento");
    expect(normalizeTermHtml("fim\n.")).toBe("fim.");
    expect(normalizeTermHtml("O paciente\nretornou")).toBe(
      "O paciente retornou",
    );
  });

  it("marcador solto vira item e caixa alta longa vira negrito", () => {
    expect(normalizeTermHtml("- evitar sol")).toBe("<li>evitar sol</li>");
    expect(normalizeTermHtml("TERMO DE CONSENTIMENTO")).toBe(
      "<strong>TERMO DE CONSENTIMENTO</strong>",
    );
    expect(normalizeTermHtml("CURTO")).toBe("CURTO");
  });
});
