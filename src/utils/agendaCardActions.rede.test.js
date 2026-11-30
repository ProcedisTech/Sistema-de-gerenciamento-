import { describe, expect, it } from "vitest";
import {
  getConsultaEmAndamento,
  getGroupedRailCardActions,
  getRailCardActions,
  getRailPrimaryLabel,
} from "./agendaCardActions.js";

const BASE = ["anamnese", "whatsapp", "reagendar"];
const COM_CANCELAR = [...BASE, "cancelar"];

function esperado(primary, secondary) {
  return { primary, secondary, emAndamento: false };
}

describe("getRailCardActions (rede)", () => {
  it.each([
    ["pendente", true, true, "confirmar", COM_CANCELAR],
    ["pendente", false, undefined, "confirmar", COM_CANCELAR],
    ["pendente", true, false, "confirmar", BASE],
    ["aguardando_confirmacao", false, true, "confirmar", COM_CANCELAR],
    ["aguardando_confirmacao", true, false, "confirmar", BASE],
    ["confirmado", true, true, "iniciar", COM_CANCELAR],
    ["confirmado", true, undefined, "iniciar", COM_CANCELAR],
    ["confirmado", true, false, "iniciar", BASE],
    ["confirmado", false, true, null, COM_CANCELAR],
    ["confirmado", undefined, true, null, COM_CANCELAR],
    ["confirmado", false, false, null, BASE],
    ["cancelado", true, true, null, BASE],
    ["concluido", true, true, null, BASE],
    ["", true, true, null, BASE],
    [null, true, true, null, BASE],
    [undefined, true, true, null, BASE],
  ])(
    "%j anamnese=%j cancelar=%j",
    (status, anamnese, cancelar, primary, sec) => {
      expect(getRailCardActions(status, anamnese, cancelar)).toEqual(
        esperado(primary, sec),
      );
    },
  );

  it("consulta em andamento minha: so 'voltar' e sem cancelar, reagendar e transferir", () => {
    const and = { emAndamento: true, minha: true, atendimentoId: "a1" };
    expect(getRailCardActions("confirmado", true, true, and)).toEqual({
      primary: "voltar",
      secondary: ["anamnese", "whatsapp"],
      emAndamento: true,
      atendimentoId: "a1",
    });
  });

  it("consulta em andamento de outra pessoa: sem principal", () => {
    const and = { emAndamento: true, minha: false, atendimentoId: "a2" };
    expect(getRailCardActions("confirmado", true, true, and)).toEqual({
      primary: null,
      secondary: ["anamnese", "whatsapp"],
      emAndamento: true,
      atendimentoId: "a2",
    });
  });

  it("andamento sem id vira atendimentoId nulo; andamento falso nao muda nada", () => {
    expect(
      getRailCardActions("pendente", true, true, {
        emAndamento: true,
        minha: true,
        atendimentoId: undefined,
      }),
    ).toEqual({
      primary: "voltar",
      secondary: ["anamnese", "whatsapp"],
      emAndamento: true,
      atendimentoId: null,
    });
    expect(
      getRailCardActions("confirmado", true, true, { emAndamento: false }),
    ).toEqual(esperado("iniciar", COM_CANCELAR));
  });

  it("devolve listas novas a cada chamada", () => {
    const a = getRailCardActions("pendente", true, true);
    const b = getRailCardActions("pendente", true, true);
    a.secondary.push("x");
    expect(b.secondary).toEqual(COM_CANCELAR);
  });
});

describe("getGroupedRailCardActions (rede)", () => {
  it.each([
    [[], true, true, null, BASE],
    [undefined, true, true, null, BASE],
    [["pendente"], true, true, "confirmar", COM_CANCELAR],
    [["pendente"], false, false, "confirmar", BASE],
    [["confirmado"], true, true, "iniciar", COM_CANCELAR],
    [["confirmado"], true, false, "iniciar", BASE],
    [["confirmado"], false, true, null, COM_CANCELAR],
    [["confirmado", "confirmado"], true, undefined, "iniciar", COM_CANCELAR],
    [["confirmado", "confirmado"], false, false, null, BASE],
    [["confirmado", "pendente"], true, true, "confirmar", COM_CANCELAR],
    [["confirmado", "pendente"], false, false, "confirmar", BASE],
    [
      ["aguardando_confirmacao", "confirmado"],
      false,
      true,
      "confirmar",
      COM_CANCELAR,
    ],
    [["cancelado", "confirmado"], true, true, null, COM_CANCELAR],
    [["cancelado", "confirmado"], true, false, null, BASE],
    [[null, "confirmado"], true, true, null, COM_CANCELAR],
    [["cancelado"], true, true, null, BASE],
  ])(
    "%j anamnese=%j cancelar=%j",
    (statuses, anamnese, cancelar, primary, sec) => {
      expect(getGroupedRailCardActions(statuses, anamnese, cancelar)).toEqual(
        esperado(primary, sec),
      );
    },
  );

  it("consulta em andamento aplica a mesma regra do card simples", () => {
    expect(
      getGroupedRailCardActions(["confirmado"], true, true, {
        emAndamento: true,
        minha: true,
        atendimentoId: "a1",
      }),
    ).toEqual({
      primary: "voltar",
      secondary: ["anamnese", "whatsapp"],
      emAndamento: true,
      atendimentoId: "a1",
    });
    expect(
      getGroupedRailCardActions(["pendente"], true, true, {
        emAndamento: true,
        minha: false,
        atendimentoId: "a2",
      }),
    ).toEqual({
      primary: null,
      secondary: ["anamnese", "whatsapp"],
      emAndamento: true,
      atendimentoId: "a2",
    });
  });
});

describe("getRailPrimaryLabel e getConsultaEmAndamento (rede)", () => {
  it("rotulos dos botoes principais", () => {
    expect(getRailPrimaryLabel("confirmar")).toBe("Confirmar");
    expect(getRailPrimaryLabel("iniciar")).toBe("Iniciar atendimento");
    expect(getRailPrimaryLabel("voltar")).toBe("Voltar à consulta");
    expect(getRailPrimaryLabel(null)).toBeNull();
    expect(getRailPrimaryLabel("outro")).toBeNull();
  });

  it("acha a consulta aberta, ignora maiuscula e confere o anfitriao como texto", () => {
    const linhas = [
      { atendimentoStatusCodigo: "encerrado", atendimentoId: "x" },
      {
        atendimentoStatusCodigo: "ABERTO",
        atendimentoId: 12,
        atendimentoAnfitriaoRoleUserId: 5,
      },
    ];
    expect(getConsultaEmAndamento(linhas, "5")).toEqual({
      emAndamento: true,
      minha: true,
      atendimentoId: "12",
    });
    expect(getConsultaEmAndamento(linhas, 6).minha).toBe(false);
    expect(getConsultaEmAndamento(linhas, null).minha).toBe(false);
  });

  it("sem consulta aberta, sem lista ou sem anfitriao", () => {
    const nada = { emAndamento: false, minha: false, atendimentoId: null };
    expect(
      getConsultaEmAndamento([{ atendimentoStatusCodigo: "abandonado" }], "1"),
    ).toEqual(nada);
    expect(getConsultaEmAndamento(undefined, "1")).toEqual(nada);
    expect(getConsultaEmAndamento(null, "1")).toEqual(nada);
    expect(
      getConsultaEmAndamento([{ atendimentoStatusCodigo: "aberto" }], "1"),
    ).toEqual({ emAndamento: true, minha: false, atendimentoId: null });
    expect(
      getConsultaEmAndamento(
        [{ atendimentoStatusCodigo: "aberto", atendimentoId: "z" }],
        undefined,
      ),
    ).toEqual({ emAndamento: true, minha: false, atendimentoId: "z" });
  });
});
