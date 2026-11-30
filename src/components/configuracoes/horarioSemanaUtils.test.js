import { describe, it, expect } from "vitest";
import {
  adicionarTurnoInteligente,
  diasConfigToDisp,
  fundirJanelasMinutos,
  hhmm,
} from "./horarioSemanaUtils.js";

const faixa = (horaInicio, horaFim) => ({ horaInicio, horaFim });
const manhaETarde = (fimDaTarde) => [
  faixa("08:00", "12:00"),
  faixa("13:00", fimDaTarde),
];

describe("horarioSemanaUtils", () => {
  it("hhmm corta os segundos e devolve vazio sem valor", () => {
    expect(hhmm("08:00:00")).toBe("08:00");
    for (const semValor of ["", null, undefined]) {
      expect(hhmm(semValor)).toBe("");
    }
  });

  it("sem turnos, o primeiro sugerido é o dia comercial", () => {
    for (const entrada of [[], null]) {
      expect(adicionarTurnoInteligente(entrada)).toEqual([
        faixa("08:00", "18:00"),
      ]);
    }
  });

  it("terminando antes das 18h, o novo turno vem após uma hora de pausa", () => {
    const original = manhaETarde("17:00");

    const novos = adicionarTurnoInteligente(original);

    expect(novos).toEqual([...manhaETarde("17:00"), faixa("18:00", "21:00")]);
    expect(original).toEqual(manhaETarde("17:00"));
  });

  it("terminando às 18h, a pausa cai para meia hora", () => {
    expect(adicionarTurnoInteligente(manhaETarde("18:00"))).toEqual([
      ...manhaETarde("18:00"),
      faixa("18:30", "21:30"),
    ]);
  });

  it("não mexe num turno curto que encosta no fim do dia", () => {
    expect(adicionarTurnoInteligente([faixa("22:40", "23:10")])).toEqual([
      faixa("22:40", "23:10"),
    ]);
  });

  it("une janelas encostadas e preserva as separadas por intervalo", () => {
    const encostadas = [faixa("08:00", "12:00"), faixa("12:00", "18:00")];

    expect(fundirJanelasMinutos(encostadas)).toEqual([{ ini: 480, fim: 1080 }]);
    expect(fundirJanelasMinutos(manhaETarde("18:00"))).toEqual([
      { ini: 480, fim: 720 },
      { ini: 780, fim: 1080 },
    ]);
  });

  it("converte só dias ligados e turnos completos em itens de disponibilidade", () => {
    const turno = faixa("08:00", "18:00");
    const semana = [
      { ativo: false, turnos: [turno] },
      { ativo: true, turnos: [turno, faixa("", "10:00")] },
    ];

    expect(diasConfigToDisp(semana)).toStrictEqual([
      { id: null, diaSemana: 1, ativo: true, ...turno },
    ]);
  });
});
