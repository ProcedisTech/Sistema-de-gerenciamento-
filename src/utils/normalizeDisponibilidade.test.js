import { describe, expect, it } from "vitest";
import { normalizeDisponibilidade } from "./normalizeDisponibilidade.js";

const clinica = [
  { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
  { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
  { diaSemana: 3, horaInicio: "08:00", horaFim: "18:00", ativo: false },
  { diaSemana: 4, horaInicio: "", horaFim: "18:00", ativo: true },
];

const diasDaClinica = [
  { diaSemana: 1, horaInicio: "08:00", horaFim: "18:00", ativo: true },
  { diaSemana: 2, horaInicio: "08:00", horaFim: "18:00" },
];

describe("normalizeDisponibilidade", () => {
  it("nulo, indefinido, objeto vazio, texto, número e verdadeiro usam a clínica filtrada", () => {
    for (const raw of [null, undefined, {}, "lixo", 42, true]) {
      expect(normalizeDisponibilidade(raw, clinica)).toEqual(diasDaClinica);
    }
  });

  it("indefinido sem o segundo argumento devolve lista vazia", () => {
    expect(normalizeDisponibilidade(undefined)).toEqual([]);
  });

  it("lista vazia continua vazia", () => {
    expect(normalizeDisponibilidade([], clinica)).toEqual([]);
  });

  it("lista legada fica só com o item válido", () => {
    const raw = [
      { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00" },
      { diaSemana: 2, horaInicio: "08:00", horaFim: "12:00", ativo: false },
      { diaSemana: 3, horaInicio: "08:00" },
      null,
    ];
    expect(normalizeDisponibilidade(raw, clinica)).toEqual([
      { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00" },
    ]);
  });

  it("seguir ligado com grade preenchida ignora os turnos", () => {
    const raw = {
      seguirHorarioClinica: true,
      turnos: [
        { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
        { diaSemana: 4, horaInicio: "14:00", horaFim: "17:00", ativo: false },
        { diaSemana: 5, horaInicio: "14:00", horaFim: "", ativo: true },
        null,
      ],
      gradeClinica: [
        { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00", ativo: true },
      ],
    };
    expect(normalizeDisponibilidade(raw, clinica)).toEqual([
      { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00", ativo: true },
    ]);
  });

  it("seguir ligado com grade vazia ou ausente usa a clínica", () => {
    expect(
      normalizeDisponibilidade(
        { seguirHorarioClinica: true, turnos: [], gradeClinica: [] },
        clinica,
      ),
    ).toEqual(diasDaClinica);
    expect(
      normalizeDisponibilidade(
        { seguirHorarioClinica: true, turnos: [] },
        clinica,
      ),
    ).toEqual(diasDaClinica);
  });

  it("seguir desligado com turno válido devolve só esse turno", () => {
    const raw = {
      seguirHorarioClinica: false,
      turnos: [
        { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
        { diaSemana: 4, horaInicio: "14:00", horaFim: "17:00", ativo: false },
        { diaSemana: 5, horaInicio: "14:00", horaFim: "", ativo: true },
        null,
      ],
      gradeClinica: clinica,
    };
    expect(normalizeDisponibilidade(raw, clinica)).toEqual([
      { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
    ]);
  });

  it("seguir desligado sem turno válido cai na grade", () => {
    const raw = {
      seguirHorarioClinica: false,
      turnos: [
        { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00", ativo: false },
      ],
      gradeClinica: [
        { diaSemana: 2, horaInicio: "08:00", horaFim: "12:00", ativo: true },
      ],
    };
    expect(normalizeDisponibilidade(raw, clinica)).toEqual([
      { diaSemana: 2, horaInicio: "08:00", horaFim: "12:00", ativo: true },
    ]);
  });

  it("seguir desligado com turnos e grade vazios usa a clínica", () => {
    expect(
      normalizeDisponibilidade(
        { seguirHorarioClinica: false, turnos: [], gradeClinica: [] },
        clinica,
      ),
    ).toEqual(diasDaClinica);
  });

  it("sem a flag, grade vazia vale antes do turno", () => {
    const raw = {
      turnos: [
        { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
        { diaSemana: 4, horaInicio: "14:00", horaFim: "17:00", ativo: false },
        { diaSemana: 5, horaInicio: "14:00", horaFim: "", ativo: true },
        null,
      ],
      gradeClinica: [],
    };
    expect(normalizeDisponibilidade(raw, clinica)).toEqual(diasDaClinica);
  });

  it("grade do envelope com item inválido cai nos turnos, não na clínica", () => {
    const turno = {
      diaSemana: 3,
      horaInicio: "09:00",
      horaFim: "13:00",
      ativo: true,
    };
    const raw = {
      seguirHorarioClinica: true,
      turnos: [turno],
      gradeClinica: [
        { diaSemana: 1, horaInicio: "", horaFim: "12:00", ativo: true },
      ],
    };
    expect(normalizeDisponibilidade(raw, clinica)).toEqual([turno]);
  });

  it("não altera a entrada", () => {
    const raw = {
      seguirHorarioClinica: false,
      turnos: [
        { diaSemana: 3, horaInicio: "09:00", horaFim: "13:00", ativo: true },
        { diaSemana: 4, horaInicio: "14:00", horaFim: "17:00", ativo: false },
        { diaSemana: 5, horaInicio: "14:00", horaFim: "", ativo: true },
        null,
      ],
      gradeClinica: [],
    };
    const antes = JSON.stringify(raw);
    const clinicaAntes = JSON.stringify(clinica);
    normalizeDisponibilidade(raw, clinica);
    expect(JSON.stringify(raw)).toBe(antes);
    expect(JSON.stringify(clinica)).toBe(clinicaAntes);
  });
});
