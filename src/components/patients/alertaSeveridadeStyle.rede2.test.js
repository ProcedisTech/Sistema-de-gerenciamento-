import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import * as estilo from "./alertaSeveridadeStyle.js";

// Caixa-preta: chaves, tamanho e impressao digital do JSON de cada tabela.
function marca(valor) {
  const json = typeof valor === "string" ? valor : JSON.stringify(valor);
  return {
    chaves: typeof valor === "object" ? Object.keys(valor) : null,
    tamanho: json.length,
    hash: createHash("sha1").update(json).digest("hex").slice(0, 8),
  };
}

const CORES = ["red", "amber", "blue", "purple"];
const FAIXA = ["ali", "pa", "med", "ant", "ana"];

describe("rede - tabelas do alerta e da faixa", () => {
  it("bordas e rotulos por cor", () => {
    expect(marca(estilo.CARD_BORDER_CLASSES)).toEqual({
      chaves: CORES,
      tamanho: 113,
      hash: "6b574e30",
    });
    expect(marca(estilo.CARD_LABEL_CLASSES)).toEqual({
      chaves: CORES,
      tamanho: 97,
      hash: "204e5e50",
    });
  });

  it("paleta da faixa", () => {
    expect(marca(estilo.FAIXA_EASE)).toMatchObject({
      tamanho: 30,
      hash: "05d21abf",
    });
    expect(marca(estilo.FAIXA_TRANSITION)).toMatchObject({
      tamanho: 92,
      hash: "84f51a96",
    });
    expect(marca(estilo.FAIXA_CONTAINER)).toEqual({
      chaves: ["crit", "ok", "nada"],
      tamanho: 117,
      hash: "c1c0bcc4",
    });
    expect(marca(estilo.FAIXA_CELL)).toEqual({
      chaves: FAIXA,
      tamanho: 115,
      hash: "2dfa66cf",
    });
    expect(marca(estilo.FAIXA_GROUP_NAME)).toEqual({
      chaves: [...FAIXA, "ctx"],
      tamanho: 138,
      hash: "305d0121",
    });
  });

  it("secoes do alerta: chaves e cor", () => {
    expect(Object.keys(estilo.SECAO_STYLE)).toEqual([
      "alergiasPrincipioAtivo",
      "antecedentes",
      "alergias",
      "medicamentos",
    ]);
    Object.values(estilo.SECAO_STYLE).forEach((s) => {
      expect(CORES).toContain(s.color);
      expect(s.Icon).toBeTruthy();
    });
  });
});
