import { describe, expect, it } from "vitest";
import { normalizeDisponibilidade } from "./normalizeDisponibilidade.js";

const faixa = (diaSemana, horaInicio, horaFim, extra = {}) => ({
  diaSemana,
  horaInicio,
  horaFim,
  ...extra,
});

const HORARIOS_CLINICA = [
  faixa(1, "08:00", "18:00", { ativo: true }),
  faixa(2, "08:00", "18:00"),
  faixa(3, "08:00", "18:00", { ativo: false }),
  faixa(4, "", "18:00", { ativo: true }),
  faixa(5, "08:00", "   "),
  null,
];
const CLINICA_VALIDA = [HORARIOS_CLINICA[0], HORARIOS_CLINICA[1]];

const envelope = ({ seguir, ...resto }) => ({
  seguirHorarioClinica: seguir,
  ...resto,
});

const TURNO_VALIDO = faixa(3, "09:00", "13:00", { ativo: true });
const TURNOS_MISTOS = [
  TURNO_VALIDO,
  faixa(4, "14:00", "17:00", { ativo: false }),
  faixa(5, "14:00", "", { ativo: true }),
  null,
];

describe("normalizeDisponibilidade", () => {
  it.each([null, undefined, "texto", 42, true])(
    "entrada %p que não é objeto devolve só os horários válidos da clínica",
    (entrada) => {
      expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual(
        CLINICA_VALIDA,
      );
    },
  );

  it("sem horários da clínica, entrada nula devolve lista vazia", () => {
    expect(normalizeDisponibilidade(undefined)).toEqual([]);
  });

  it("objeto vazio cai nos horários da clínica", () => {
    expect(normalizeDisponibilidade({}, HORARIOS_CLINICA)).toEqual(
      CLINICA_VALIDA,
    );
  });

  it("lista vazia continua vazia, mesmo com clínica informada", () => {
    expect(normalizeDisponibilidade([], HORARIOS_CLINICA)).toEqual([]);
  });

  it("lista antiga mantém só itens completos e não desativados", () => {
    const entrada = [
      faixa(1, "08:00", "12:00"),
      faixa(2, "08:00", "12:00", { ativo: false }),
      faixa(3, "08:00"),
      faixa(4, "08:00", "  "),
      "solto",
      null,
    ];
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual([
      faixa(1, "08:00", "12:00"),
    ]);
  });

  it("seguindo a clínica, a grade preenchida vale e os turnos são ignorados", () => {
    const entrada = envelope({
      seguir: true,
      turnos: TURNOS_MISTOS,
      gradeClinica: [faixa(1, "08:00", "12:00", { ativo: true })],
    });
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual([
      faixa(1, "08:00", "12:00", { ativo: true }),
    ]);
  });

  it("seguindo a clínica com grade vazia ou ausente usa os horários da clínica", () => {
    const comGradeVazia = envelope({
      seguir: true,
      turnos: [],
      gradeClinica: [],
    });
    const semGrade = envelope({ seguir: true, turnos: [] });
    expect(normalizeDisponibilidade(comGradeVazia, HORARIOS_CLINICA)).toEqual(
      CLINICA_VALIDA,
    );
    expect(normalizeDisponibilidade(semGrade, HORARIOS_CLINICA)).toEqual(
      CLINICA_VALIDA,
    );
  });

  it("sem seguir a clínica, um turno válido vence a grade", () => {
    const entrada = envelope({
      seguir: false,
      turnos: TURNOS_MISTOS,
      gradeClinica: HORARIOS_CLINICA,
    });
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual([
      TURNO_VALIDO,
    ]);
  });

  it("sem seguir a clínica e sem turno válido, usa a grade do envelope", () => {
    const entrada = envelope({
      seguir: false,
      turnos: [faixa(1, "08:00", "12:00", { ativo: false })],
      gradeClinica: [faixa(2, "08:00", "12:00", { ativo: true })],
    });
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual([
      faixa(2, "08:00", "12:00", { ativo: true }),
    ]);
  });

  it("sem seguir a clínica, com turnos e grade vazios, usa os horários da clínica", () => {
    const vazio = [];
    const entrada = envelope({
      seguir: false,
      turnos: vazio,
      gradeClinica: vazio,
    });
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual(
      CLINICA_VALIDA,
    );
  });

  it("sem a flag, grade vazia usa a clínica antes de olhar os turnos", () => {
    const entrada = { turnos: TURNOS_MISTOS, gradeClinica: [] };
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual(
      CLINICA_VALIDA,
    );
  });

  it("grade do envelope sem item válido cai nos turnos e não na clínica", () => {
    const entrada = envelope({
      seguir: true,
      turnos: [TURNO_VALIDO],
      gradeClinica: [faixa(1, "", "12:00", { ativo: true })],
    });
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual([
      TURNO_VALIDO,
    ]);
  });

  it("sem turno, sem grade válida e sem clínica devolve lista vazia", () => {
    const entrada = envelope({
      seguir: true,
      turnos: [],
      gradeClinica: [faixa(1, "", "")],
    });
    expect(normalizeDisponibilidade(entrada)).toEqual([]);
  });

  it("turnos que não são lista são tratados como ausentes", () => {
    const entrada = envelope({
      seguir: false,
      turnos: "x",
      gradeClinica: undefined,
    });
    expect(normalizeDisponibilidade(entrada, HORARIOS_CLINICA)).toEqual(
      CLINICA_VALIDA,
    );
  });

  it("não altera a entrada nem a lista da clínica", () => {
    const entrada = envelope({ seguir: false, turnos: TURNOS_MISTOS });
    const antesEntrada = JSON.stringify(entrada);
    const antesClinica = JSON.stringify(HORARIOS_CLINICA);
    normalizeDisponibilidade(entrada, HORARIOS_CLINICA);
    expect(JSON.stringify(entrada)).toBe(antesEntrada);
    expect(JSON.stringify(HORARIOS_CLINICA)).toBe(antesClinica);
  });
});
