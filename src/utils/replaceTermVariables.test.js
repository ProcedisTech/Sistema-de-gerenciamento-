import { describe, expect, it } from "vitest";
import * as termo from "./replaceTermVariables";

const preencher = (texto, dados = { pac: { nome: "Bia Rocha" } }) =>
  termo.replaceTermVariables(texto, dados);

describe("data no formato brasileiro", () => {
  it.each([undefined, null, "", "   "])("ausência (%j) sai em branco", (v) => {
    expect(termo.formatDateBR(v)).toBe("");
  });

  it("converte ISO e deixa intacto o restante", () => {
    const entradas = ["1987-11-30", "30/11/1987", "sem data"];
    expect(entradas.map((v) => termo.formatDateBR(v))).toEqual([
      "30/11/1987",
      "30/11/1987",
      "sem data",
    ]);
  });
});

describe("preenchimento das variáveis do termo", () => {
  it("texto inexistente não gera saída", () => {
    for (const nada of [undefined, null, ""]) {
      expect(preencher(nada)).toBe("");
    }
  });

  it("o nome entra onde estava a variável", () => {
    expect(preencher("Eu, [NOME DO PACIENTE], aceito.")).toBe(
      "Eu, Bia Rocha, aceito.",
    );
  });

  it.each([
    ["espaços sobrando", "[ NOME   DO  PACIENTE ]"],
    ["marcação interna", "[NOME DO <b>PACIENTE</b>]"],
    ["caractere de largura zero", "[NOME DO PACI\u200bENTE]"],
    ["colchetes em entidade", "&#91;NOME DO PACIENTE&#93;"],
  ])("reconhece a variável com %s", (_rotulo, variavel) => {
    expect(preencher(`Sra. ${variavel}`)).toBe("Sra. Bia Rocha");
  });

  it("dados cadastrais, clínica e profissional substituem cada variável", () => {
    const pares = [
      ["CPF DO PACIENTE", "123"],
      ["DATA DE NASCIMENTO DO PACIENTE", "30/11/1987"],
      ["TELEFONE DO PACIENTE", "888"],
      ["NOME DA CLÍNICA", "Aurora"],
      ["CNPJ DA CLÍNICA", "77"],
      ["NOME DO PROFISSIONAL", "Dr. Caio"],
    ];
    const modelo = pares.map(([chave]) => `[${chave}]`).join(" / ");
    const saida = preencher(modelo, {
      pac: { cpf: "123", dataNascimento: "1987-11-30", telefone: "888" },
      clinica: { nome: "Aurora", cnpj: "77" },
      prof: { nome: "Dr. Caio" },
    });
    expect(saida).toBe(pares.map(([, valor]) => valor).join(" / "));
  });

  it("variável sem dado permanece escrita", () => {
    const modelo = "Seu CPF: [CPF DO PACIENTE]";
    expect(preencher(modelo, { pac: {} })).toBe(modelo);
  });

  it("a menção ao RG é retirada quando o paciente não tem um", () => {
    const frase = "João, portador do RG [RG DO PACIENTE] e maior de idade";
    expect(preencher(frase, { pac: {} })).toBe(
      "João, portador do maior de idade",
    );
  });

  it("procedimento desconhecido deixa 45 sublinhados para escrever", () => {
    const traco = new Array(46).join("_");
    expect(preencher("Farei [PROCEDIMENTO] hoje", {})).toBe(
      `Farei ${traco} hoje`,
    );
  });

  it.each([
    ["PROCEDIMENTO", { procedimento: "Botox" }, "Botox"],
    [
      "NOME DO PROCEDIMENTO",
      { procedimento: { nomeProcedimento: "Lifting" } },
      "Lifting",
    ],
    ["TRATAMENTO", { nomeProcedimento: "Limpeza" }, "Limpeza"],
    [
      "DESCRIÇÃO DO PROCEDIMENTO",
      { procedimentos: [{ nome: "Botox" }, { procedimentoNome: "Luz" }] },
      "Botox, Luz",
    ],
  ])("[%s] busca o nome na fonte informada", (chave, dados, nome) => {
    expect(preencher(`[${chave}]`, dados)).toBe(nome);
  });
});

describe("arrumação do HTML do termo", () => {
  it("emenda as linhas que foram partidas", () => {
    const casos = {
      "acompa-\nnhamento": "acompanhamento",
      "hiper\ntrofia": "hipertrofia",
      "ciente\n;": "ciente;",
      "A pele\nficou lisa": "A pele ficou lisa",
    };
    for (const [partido, inteiro] of Object.entries(casos)) {
      expect(termo.normalizeTermHtml(partido)).toBe(inteiro);
    }
  });

  it("transforma traço em item de lista e destaca título longo", () => {
    const arrumar = termo.normalizeTermHtml;
    expect(arrumar("- beber água")).toBe("<li>beber água</li>");
    expect(arrumar("RISCOS E CUIDADOS")).toBe(
      "<strong>RISCOS E CUIDADOS</strong>",
    );
    expect(arrumar("AVISO")).toBe("AVISO");
  });
});
