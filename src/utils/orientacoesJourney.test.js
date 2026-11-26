import { describe, expect, it } from "vitest";
import { BIOESTIMULADOR_ORIENTACOES } from "./orientacoesJourney.js";
import { DEFAULT_ORIENTACOES } from "./orientacoesJourney.js";
import { FIOS_ORIENTACOES } from "./orientacoesJourney.js";
import { PEELING_LASER_ORIENTACOES } from "./orientacoesJourney.js";
import { PREENCHIMENTO_ORIENTACOES } from "./orientacoesJourney.js";
import { TOXINA_ORIENTACOES } from "./orientacoesJourney.js";
import { getPresetOrientacoesByProcedimento } from "./orientacoesJourney.js";
import { newOrientacaoId } from "./orientacoesJourney.js";
import { normalizeOrientacoesTemplateResponse } from "./orientacoesJourney.js";
import { normalizeWaPhoneDigits } from "./orientacoesJourney.js";

function confere(nome, lista, quantidade) {
  const obtida = getPresetOrientacoesByProcedimento(nome);
  expect(Object.is(obtida, lista)).toBe(true);
  expect(obtida.length === quantidade).toBe(true);
}

describe("orientacoesJourney", () => {
  it("ácido hialurônico labial cai em preenchimento", () => {
    confere("ácido hialurônico labial", PREENCHIMENTO_ORIENTACOES, 8);
  });

  it("Toxina tem sete cuidados", () => {
    confere("Toxina", TOXINA_ORIENTACOES, 7);
  });

  it("sculptra, fio pdo e peeling têm seis", () => {
    confere(["sculptra"], BIOESTIMULADOR_ORIENTACOES, 6);
    confere("fio pdo", FIOS_ORIENTACOES, 6);
    confere("peeling", PEELING_LASER_ORIENTACOES, 6);
  });

  it("consulta e vazio usam o padrão", () => {
    confere("consulta", DEFAULT_ORIENTACOES, 6);
    confere([], DEFAULT_ORIENTACOES, 6);
  });

  it("botox, radiesse e mento; momento fica no padrão", () => {
    confere("botox", TOXINA_ORIENTACOES, 7);
    confere("radiesse", BIOESTIMULADOR_ORIENTACOES, 6);
    confere("mento", PREENCHIMENTO_ORIENTACOES, 8);
    confere("momento", DEFAULT_ORIENTACOES, 6);
  });

  it("telefone, template nulo e identificador", () => {
    expect(normalizeWaPhoneDigits("") === "").toBe(true);
    expect(normalizeWaPhoneDigits("11999") === "5511999").toBe(true);
    expect(normalizeWaPhoneDigits("5511999") === "5511999").toBe(true);
    expect(normalizeOrientacoesTemplateResponse(null).length === 0).toBe(true);
    expect(String(newOrientacaoId()).length > 0).toBe(true);
  });
});
