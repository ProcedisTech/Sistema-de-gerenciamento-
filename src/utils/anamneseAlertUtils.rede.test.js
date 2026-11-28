import { describe, expect, it } from "vitest";
import {
  getPerguntaIdFromResp,
  isRespostaCategoria,
  isRespostaPositiva,
  isRespostaPreocupante,
  isRespostaPrioridadeAlerta,
  renderRespostaValue,
  textoPerguntaResposta,
} from "./anamneseAlertUtils";

describe("rede · valor da resposta de anamnese", () => {
  it("vazio, texto, número, sim e não", () => {
    expect(renderRespostaValue("")).toBe("-");
    expect(renderRespostaValue("sim")).toBe("-");
    expect(renderRespostaValue({ respostaTexto: "dor" })).toBe("dor");
    expect(renderRespostaValue({ respostaNumero: 0 })).toBe("0");
    expect(renderRespostaValue({ respostaNumero: 3 })).toBe("3");
    expect(renderRespostaValue({ respostaBoolean: true })).toBe("Sim");
    expect(renderRespostaValue({ respostaBoolean: false })).toBe("Não");
    expect(renderRespostaValue({ opcaoSelecionada: "Corte" })).toBe("Corte");
    expect(
      renderRespostaValue({ opcoesSelecionadasLabels: ["Corte", "Cor"] }),
    ).toBe("Corte, Cor");
    expect(renderRespostaValue({ opcoesSelecionadas: ["a"] })).toBe("-");
    expect(
      renderRespostaValue({
        opcoesSelecionadasLabels: ["A"],
        respostaTexto: "dor",
        opcaoSelecionada: "Corte",
      }),
    ).toBe("Corte");
    expect(
      renderRespostaValue({
        opcoesSelecionadasLabels: ["A", "B"],
        respostaTexto: "dor",
      }),
    ).toBe("A, B");
    expect(() => renderRespostaValue(null)).toThrow(TypeError);
  });

  it("alerta só nos três textos", () => {
    expect(isRespostaPrioridadeAlerta({ prioridade: "ALERTA" })).toBe(true);
    expect(isRespostaPrioridadeAlerta({ prioridade: "alerta" })).toBe(true);
    expect(isRespostaPrioridadeAlerta({ prioridade: "alert" })).toBe(true);
    expect(isRespostaPrioridadeAlerta({ priority: "ALERTA" })).toBe(true);
    expect(
      isRespostaPrioridadeAlerta({ pergunta: { prioridade: "ALERTA" } }),
    ).toBe(true);
    expect(isRespostaPrioridadeAlerta({ prioridade: "NORMAL" })).toBe(false);
    expect(isRespostaPrioridadeAlerta({ prioridade: "CRITICA" })).toBe(false);
    expect(isRespostaPrioridadeAlerta({ prioridade: "alerting" })).toBe(false);
    expect(isRespostaPrioridadeAlerta({ foo: "ALERTA" })).toBe(false);
    expect(isRespostaPrioridadeAlerta("")).toBe(false);
    expect(isRespostaPrioridadeAlerta(null)).toBe(false);
    expect(isRespostaPrioridadeAlerta(undefined)).toBe(false);
  });

  it("preocupante e positiva", () => {
    expect(isRespostaPreocupante({ respostaTexto: "dor" })).toBe(true);
    expect(isRespostaPreocupante({ respostaNumero: 0 })).toBe(true);
    expect(isRespostaPreocupante({ respostaBoolean: true })).toBe(true);
    expect(isRespostaPreocupante({ respostaBoolean: false })).toBe(false);
    expect(isRespostaPreocupante({ opcoesSelecionadas: ["a"] })).toBe(true);
    expect(isRespostaPreocupante({ perguntaOpcaoId: "op1" })).toBe(true);
    expect(isRespostaPreocupante("")).toBe(false);
    expect(isRespostaPositiva({ respostaTexto: "dor" })).toBe(true);
    expect(isRespostaPositiva({ respostaNumero: 3 })).toBe(false);
    expect(isRespostaPositiva({ respostaBoolean: true })).toBe(true);
    expect(isRespostaPositiva({ respostaBoolean: false })).toBe(false);
    expect(
      isRespostaPositiva({ respostaBoolean: false, respostaTexto: "dor" }),
    ).toBe(false);
    expect(isRespostaPositiva({ opcoesSelecionadas: ["a"] })).toBe(true);
    expect(isRespostaPositiva({ perguntaOpcaoId: "op1" })).toBe(true);
    expect(() => isRespostaPositiva(null)).toThrow(TypeError);
    expect(() => isRespostaPreocupante(null)).toThrow(TypeError);
  });

  it("texto da pergunta, categoria e identificador", () => {
    expect(textoPerguntaResposta(null)).toBe("Pergunta");
    expect(textoPerguntaResposta({ pergunta: { descricao: "Queixa" } })).toBe(
      "Queixa",
    );
    expect(textoPerguntaResposta({ pergunta: { enunciado: "Queixa" } })).toBe(
      "Pergunta",
    );
    expect(
      isRespostaCategoria(
        { pergunta: { categoriaNome: "Alergia" } },
        "alergia",
      ),
    ).toBe(true);
    expect(
      isRespostaCategoria({ categoria: { nome: "Alergia" } }, "ALERGIA"),
    ).toBe(true);
    expect(
      isRespostaCategoria(
        { pergunta: { categoria: { nome: "Alergia" } } },
        "alergia",
      ),
    ).toBe(true);
    expect(
      isRespostaCategoria({ pergunta: { categoria: "Alergia" } }, "alergia"),
    ).toBe(false);
    expect(isRespostaCategoria(null, "alergia")).toBe(false);
    expect(getPerguntaIdFromResp({ perguntaId: "p1", id: "i1" })).toBe("p1");
    expect(getPerguntaIdFromResp({ pergunta: { id: "n1" } })).toBe("n1");
    expect(getPerguntaIdFromResp({ id: "i1" })).toBe(null);
    expect(getPerguntaIdFromResp("")).toBe(null);
    expect(() => getPerguntaIdFromResp(null)).toThrow(TypeError);
  });
});
