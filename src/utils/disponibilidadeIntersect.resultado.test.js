import { describe, expect, it } from "vitest";
import { dentroDaDisponibilidade } from "./disponibilidadeIntersect";

const SEGUNDA = "2026-09-21";
const GRADE = [
  { diaSemana: 1, horaInicio: "09:00", horaFim: "12:00", ativo: true },
];

describe("dentroDaDisponibilidade", () => {
  it("nulo e sem hora devolvem verdadeiro", () => {
    expect(dentroDaDisponibilidade(null, GRADE)).toBe(true);
    expect(dentroDaDisponibilidade({ dataAgendamento: SEGUNDA }, GRADE)).toBe(
      true,
    );
  });

  it("sem grade devolve verdadeiro", () => {
    expect(
      dentroDaDisponibilidade(
        { dataAgendamento: SEGUNDA, horaInicio: "10:00" },
        null,
      ),
    ).toBe(true);
  });

  it("a hora entra no início e sai no fim do turno", () => {
    expect(
      dentroDaDisponibilidade(
        { dataAgendamento: SEGUNDA, horaInicio: "09:00" },
        GRADE,
      ),
    ).toBe(true);
    expect(
      dentroDaDisponibilidade(
        { dataAgendamento: SEGUNDA, horaInicio: "12:00" },
        GRADE,
      ),
    ).toBe(false);
  });
});
