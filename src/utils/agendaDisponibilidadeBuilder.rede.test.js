import { describe, expect, it } from "vitest";
import {
  abbreviatePatientName,
  buildDaySlotList,
  countFitsInFreeWindows,
  freeWindowsFromOccupied,
} from "./agendaDisponibilidadeBuilder.js";

const MON = "2026-09-21";
const base = {
  iso: MON,
  disponibilidade: [],
  dtos: [],
  duracaoMin: 30,
  profissionalRoleUserId: "",
  todayIso: "2026-09-01",
  currentMinutes: 0,
};
const DOIS_TURNOS = [
  { diaSemana: 1, horaInicio: "08:00", horaFim: "10:00", ativo: true },
  { diaSemana: 1, horaInicio: "14:00", horaFim: "16:00", ativo: true },
];
const slot = (m, hhmm) => m.slots.find((s) => s.hhmm === hhmm);

describe("rede — buildDaySlotList", () => {
  it("sem iso devolve modelo vazio", () => {
    for (const iso of ["", null, undefined]) {
      expect(buildDaySlotList({ ...base, iso })).toEqual({
        headerTitle: "",
        expedienteLabel: "",
        dayStartMin: 0,
        dayEndMin: 0,
        isFallback: false,
        windows: [],
        slots: [],
      });
    }
  });

  it("clínica com dois turnos: pula o intervalo e mantém limites do dia", () => {
    const m = buildDaySlotList({ ...base, clinicaHorarios: DOIS_TURNOS });
    expect(m.isFallback).toBe(false);
    expect(m.dayStartMin).toBe(480);
    expect(m.dayEndMin).toBe(960);
    expect(m.slots.map((s) => s.hhmm)).toEqual([
      "08:00",
      "08:30",
      "09:00",
      "09:30",
      "14:00",
      "14:30",
      "15:00",
      "15:30",
    ]);
    expect(m.slots.every((s) => s.state === "livre" && s.clickable)).toBe(true);
    expect(m.windows).toHaveLength(2);
    expect(m.headerTitle.length).toBeGreaterThan(0);
    expect(typeof m.expedienteLabel).toBe("string");
  });

  it("clínica com lista vazia ou ausente cai no comercial, sem fallback", () => {
    for (const clinicaHorarios of [[], undefined, null, "x"]) {
      const m = buildDaySlotList({ ...base, clinicaHorarios });
      expect(m.isFallback).toBe(false);
      expect(m.slots.length).toBeGreaterThan(0);
    }
  });

  it("clínica só com outro dia ou dia inativo: nenhum slot", () => {
    const m = buildDaySlotList({
      ...base,
      clinicaHorarios: [
        { diaSemana: 2, horaInicio: "08:00", horaFim: "12:00", ativo: true },
      ],
    });
    expect(m.slots).toEqual([]);
    expect(m.windows).toEqual([]);
    expect(m.isFallback).toBe(false);
    const inativo = buildDaySlotList({
      ...base,
      clinicaHorarios: [
        { diaSemana: 1, horaInicio: "08:00", horaFim: "12:00", ativo: false },
      ],
    });
    expect(inativo.slots).toEqual([]);
  });

  it("com profissional: grade real usada; sem janela no dia vira fallback comercial", () => {
    const real = buildDaySlotList({
      ...base,
      profissionalRoleUserId: "p1",
      disponibilidade: [
        { diaSemana: 1, horaInicio: "09:00", horaFim: "11:00", ativo: true },
      ],
      clinicaHorarios: DOIS_TURNOS,
    });
    expect(real.isFallback).toBe(false);
    expect(real.slots.map((s) => s.hhmm)).toEqual([
      "09:00",
      "09:30",
      "10:00",
      "10:30",
    ]);
    const vazio = buildDaySlotList({
      ...base,
      profissionalRoleUserId: "p1",
      disponibilidade: [],
      clinicaHorarios: DOIS_TURNOS,
    });
    expect(vazio.isFallback).toBe(true);
    expect(vazio.slots.length).toBeGreaterThan(0);
  });

  it("duração maior que o espaço restante não permite iniciar", () => {
    const m = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      duracaoMin: 90,
    });
    expect(slot(m, "08:00").clickable).toBe(true);
    expect(slot(m, "08:30").clickable).toBe(true);
    expect(slot(m, "09:00").clickable).toBe(false);
    expect(slot(m, "14:30").clickable).toBe(true);
    expect(slot(m, "15:00").clickable).toBe(false);
    const curta = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      duracaoMin: 60,
    });
    expect(slot(curta, "08:00").clickable).toBe(true);
    expect(slot(curta, "09:00").clickable).toBe(true);
    expect(slot(curta, "09:30").clickable).toBe(false);
    expect(slot(curta, "15:00").clickable).toBe(true);
    expect(slot(curta, "15:30").clickable).toBe(false);
  });

  it("passo e duração inválidos usam padrão; passo mínimo é 5", () => {
    const a = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      stepMin: "abc",
      duracaoMin: "x",
    });
    expect(a.slots).toHaveLength(8);
    const b = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      stepMin: 1,
    });
    expect(b.slots[1].startMin - b.slots[0].startMin).toBe(5);
    expect(b.slots[0].endMin - b.slots[0].startMin).toBe(5);
    const c = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      stepMin: 60,
    });
    expect(c.slots.map((s) => s.hhmm)).toEqual([
      "08:00",
      "09:00",
      "14:00",
      "15:00",
    ]);
  });

  it("passado: dia anterior inteiro, hoje até o minuto atual", () => {
    const ontem = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      todayIso: "2026-09-22",
    });
    expect(ontem.slots.every((s) => s.state === "passado")).toBe(true);
    expect(ontem.slots[0].observacao).toBe("horário já passou");
    expect(ontem.slots[0].clickable).toBe(false);
    const hoje = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      todayIso: MON,
      currentMinutes: 14 * 60 + 30,
    });
    expect(hoje.slots.map((s) => s.state)).toEqual([
      "passado",
      "passado",
      "passado",
      "passado",
      "passado",
      "livre",
      "livre",
      "livre",
    ]);
    const nome = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      todayIso: MON,
      currentMinutes: undefined,
      currentBrasiliaMinutes: 9 * 60,
    });
    expect(slot(nome, "08:30").state).toBe("passado");
    expect(slot(nome, "09:00").state).toBe("livre");
  });

  it("seleção pontual e em intervalo", () => {
    const pontual = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      selectedFormIso: MON,
      selectedFormHora: "09:00:00",
    });
    expect(
      pontual.slots.filter((s) => s.state === "selecionado").map((s) => s.hhmm),
    ).toEqual(["09:00"]);
    expect(slot(pontual, "09:00").clickable).toBe(true);
    const faixa = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      selectedFormIso: MON,
      selectedFormHora: "14:00",
      selectedRangeFimSlot: "15:00",
    });
    expect(
      faixa.slots.filter((s) => s.state === "selecionado").map((s) => s.hhmm),
    ).toEqual(["14:00", "14:30"]);
    const outroDia = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      selectedFormIso: "2026-09-22",
      selectedFormHora: "09:00",
    });
    expect(outroDia.slots.some((s) => s.state === "selecionado")).toBe(false);
  });

  it("ocupado e bloqueio vindos dos dtos", () => {
    const dtos = [
      {
        id: 7,
        dataAgendamento: MON,
        horaInicio: "08:00",
        horaFim: "09:00",
        pacienteNome: "Maria da Silva Souza",
        catalogoProcedimentoNome: " Limpeza ",
        statusCodigo: "confirmado",
      },
      {
        id: 8,
        dataAgendamento: MON,
        horaInicio: "14:00",
        horaFim: "14:30",
        tipoProcedimentoCodigo: "BLOQUEIO",
        observacao: " Reunião ",
      },
      {
        id: 9,
        dataAgendamento: MON,
        horaInicio: "15:00",
        horaFim: "15:30",
        tipoProcedimentoCodigo: "bloqueio",
        catalogoProcedimentoNome: "Feriado",
      },
      {
        id: 10,
        dataAgendamento: MON,
        horaInicio: "09:00",
        horaFim: "09:30",
        pacienteNome: "Cancelado",
        statusCodigo: "cancelado",
      },
    ];
    const m = buildDaySlotList({ ...base, clinicaHorarios: DOIS_TURNOS, dtos });
    expect(slot(m, "08:00")).toMatchObject({
      state: "ocupado",
      label: "Maria S.",
      sublabel: "Limpeza",
      agendaId: "7",
      clickable: false,
    });
    expect(slot(m, "08:30").state).toBe("ocupado");
    expect(slot(m, "14:00")).toMatchObject({
      state: "bloqueio",
      observacao: "Reunião",
    });
    expect(slot(m, "14:00").agendaId).toBeUndefined();
    expect(slot(m, "15:00")).toMatchObject({
      state: "bloqueio",
      observacao: "Feriado",
    });
    expect(slot(m, "09:00").state).toBe("livre");
    const excl = buildDaySlotList({
      ...base,
      clinicaHorarios: DOIS_TURNOS,
      dtos,
      excludeAgendaId: 7,
    });
    expect(slot(excl, "08:00").state).toBe("livre");
  });

  it("dto de outro profissional não ocupa a agenda do profissional escolhido", () => {
    const dtos = [
      {
        id: 1,
        dataAgendamento: MON,
        horaInicio: "09:00",
        horaFim: "10:00",
        pacienteNome: "Ana",
        statusCodigo: "confirmado",
        profissionalRoleUserId: "outro",
      },
    ];
    const disponibilidade = [
      { diaSemana: 1, horaInicio: "09:00", horaFim: "11:00", ativo: true },
    ];
    const meu = buildDaySlotList({
      ...base,
      disponibilidade,
      dtos,
      profissionalRoleUserId: "p1",
    });
    expect(slot(meu, "09:00").state).toBe("livre");
    const dele = buildDaySlotList({
      ...base,
      disponibilidade,
      dtos,
      profissionalRoleUserId: "outro",
    });
    expect(slot(dele, "09:00")).toMatchObject({
      state: "ocupado",
      label: "Ana",
    });
  });
});

describe("rede — auxiliares do builder", () => {
  it("abbreviatePatientName", () => {
    expect(abbreviatePatientName("")).toBe("");
    expect(abbreviatePatientName(null)).toBe("");
    expect(abbreviatePatientName("  Ana ")).toBe("Ana");
    expect(abbreviatePatientName("ana  maria   souza")).toBe("ana S.");
  });

  it("freeWindowsFromOccupied e countFitsInFreeWindows", () => {
    const w = [{ startMin: 480, endMin: 600 }];
    expect(
      freeWindowsFromOccupied(w, [{ startMin: 510, endMin: 540 }]),
    ).toEqual([
      { startMin: 480, endMin: 510 },
      { startMin: 540, endMin: 600 },
    ]);
    expect(
      freeWindowsFromOccupied(w, [{ startMin: 400, endMin: 700 }]),
    ).toEqual([]);
    expect(
      freeWindowsFromOccupied(w, [{ startMin: 700, endMin: 600 }, null]),
    ).toEqual(w);
    expect(freeWindowsFromOccupied(null, null)).toEqual([]);
    expect(
      countFitsInFreeWindows([{ startMin: 480, endMin: 600 }], 60),
    ).toEqual({
      vagas: 3,
      maiorJanelaLivreMinutos: 120,
    });
    expect(countFitsInFreeWindows(null, 30)).toEqual({
      vagas: 0,
      maiorJanelaLivreMinutos: 0,
    });
  });
});
