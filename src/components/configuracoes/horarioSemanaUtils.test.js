import { describe, expect, it } from "vitest";
import {
  adicionarTurnoInteligente,
  diasConfigToDisp,
  fundirJanelasMinutos,
  hhmm,
} from "./horarioSemanaUtils.js";

const turno = (horaInicio, horaFim) => ({ horaInicio, horaFim });

describe("horário da semana: horas, turno novo e janelas", () => {
  it("hhmm recorta segundos e vazio vira texto vazio", () => {
    expect(hhmm("08:00:00")).toBe("08:00");
    expect(hhmm("")).toBe("");
    expect(hhmm(null)).toBe("");
    expect(hhmm(undefined)).toBe("");
  });

  it("lista vazia vira 08:00–18:00", () => {
    expect(adicionarTurnoInteligente([])).toEqual([turno("08:00", "18:00")]);
    expect(adicionarTurnoInteligente(null)).toEqual([turno("08:00", "18:00")]);
  });

  it("último fim 17:00 acrescenta 18:00–21:00", () => {
    const lista = [turno("08:00", "12:00"), turno("13:00", "17:00")];
    expect(adicionarTurnoInteligente(lista).at(-1)).toEqual(
      turno("18:00", "21:00"),
    );
    expect(lista).toEqual([turno("08:00", "12:00"), turno("13:00", "17:00")]);
  });

  it("último fim 18:00 acrescenta 18:30–21:30", () => {
    const lista = [turno("08:00", "12:00"), turno("13:00", "18:00")];
    expect(adicionarTurnoInteligente(lista).at(-1)).toEqual(
      turno("18:30", "21:30"),
    );
  });

  it("turno com menos de 62 minutos não muda", () => {
    const lista = [turno("22:40", "23:10")];
    expect(adicionarTurnoInteligente(lista)).toEqual(lista);
  });

  it("08–12 com 12–18 vira uma janela e 08–12 com 13–18 ficam duas", () => {
    expect(
      fundirJanelasMinutos([turno("08:00", "12:00"), turno("12:00", "18:00")]),
    ).toEqual([{ ini: 8 * 60, fim: 18 * 60 }]);
    expect(
      fundirJanelasMinutos([turno("08:00", "12:00"), turno("13:00", "18:00")]),
    ).toEqual([
      { ini: 8 * 60, fim: 12 * 60 },
      { ini: 13 * 60, fim: 18 * 60 },
    ]);
  });

  it("a volta para a disponibilidade leva id nulo, dia, horas e ativo", () => {
    const dias = [
      { ativo: false, turnos: [turno("08:00", "18:00")] },
      { ativo: true, turnos: [turno("08:00", "18:00"), turno("", "10:00")] },
    ];
    expect(diasConfigToDisp(dias)).toEqual([
      {
        id: null,
        diaSemana: 1,
        horaInicio: "08:00",
        horaFim: "18:00",
        ativo: true,
      },
    ]);
  });
});
