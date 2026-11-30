import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHIP_FILTERS,
  GRUPO_LABELS,
  TIPOS_AGENDA,
  TIPOS_CONFIRMACAO,
  TIPOS_SUGESTAO,
  TIPO_VERBO,
  countByChip,
  filterByChip,
  formatarMensagemNotificacao as msg,
  formatarTempoRelativo,
  groupNotificacoes,
  grupoTemporal,
  lerPayload,
  matchesChip,
} from "./notificacaoFormat.js";

const T = "agenda_profissional_transferido";
const completo = {
  pacienteNome: "Ana",
  dataAgendamento: "2026-03-05",
  horaInicio: "09:30",
  procedimentoNome: "Botox",
  profissionalAnteriorNome: "Dr A",
  profissionalNovoNome: "Dra B",
};
const sem = (...chaves) => {
  const p = { ...completo };
  for (const c of chaves) delete p[c];
  return p;
};

describe("notificacaoFormat - rede", () => {
  it("listas e rotulos", () => {
    expect(TIPOS_AGENDA).toEqual(["agenda_cancelada", "agenda_reagendada", T]);
    expect(TIPOS_SUGESTAO).toEqual(["SUGESTAO_PROCEDIMENTO"]);
    expect(TIPOS_CONFIRMACAO).toHaveLength(3);
    expect(Object.keys(TIPO_VERBO)).toHaveLength(7);
    expect(CHIP_FILTERS.map((c) => c.id)).toEqual([
      "todas",
      "sugestoes",
      "confirmacoes",
      "agenda",
    ]);
    expect(GRUPO_LABELS.hoje).toBe("Hoje");
  });

  it("lerPayload: objeto, texto JSON, lixo e vazio", () => {
    const o = { a: 1 };
    expect(lerPayload(o)).toBe(o);
    expect(lerPayload('{"a":2}')).toEqual({ a: 2 });
    expect(lerPayload("{quebrado")).toEqual({});
    for (const v of [null, undefined, "", 0, 5, false]) {
      expect(lerPayload(v)).toEqual({});
    }
  });

  it("transferencia: combinacoes de nome/quando/de/para", () => {
    const m = (p) => msg({ tipo: T, payload: p });
    expect(m(completo)).toBe(
      "Agendamento de Ana em 05/03 às 09:30 (Botox) transferido de Dr A para Dra B",
    );
    expect(m(sem("procedimentoNome"))).toBe(
      "Agendamento de Ana em 05/03 às 09:30 transferido de Dr A para Dra B",
    );
    expect(m(sem("profissionalAnteriorNome"))).toBe(
      "Agendamento de Ana em 05/03 às 09:30 (Botox) transferido para Dra B",
    );
    expect(m(sem("dataAgendamento", "horaInicio"))).toBe(
      "Agendamento de Ana com profissional transferido",
    );
    expect(m(sem("pacienteNome"))).toBe(
      "Agendamento transferido de Dr A para Dra B",
    );
    const reserva = "Transferência de profissional no agendamento";
    expect(m(sem("profissionalNovoNome"))).toBe(reserva);
    expect(m(sem("profissionalNovoNome", "profissionalAnteriorNome"))).toBe(
      reserva,
    );
    expect(m({})).toBe(reserva);
    expect(msg({ tipo: T })).toBe(reserva);
  });

  it("confirmacoes, cancelamento, reagendamento e sugestao", () => {
    const p = {
      pacienteNome: "Ana",
      dataAgendamento: "05/03/2026",
      horaInicio: "10:00",
    };
    expect(msg({ tipo: "paciente_recusou", payload: p })).toBe(
      "Ana recusou em 05/03 às 10:00",
    );
    expect(
      msg({ tipo: "paciente_confirmou", payload: { pacienteNome: "Ana" } }),
    ).toBe("Ana confirmou presença");
    expect(msg({ tipo: "paciente_sem_resposta" })).toBe(
      "Paciente não respondeu",
    );
    expect(
      msg({ tipo: "agenda_cancelada", payload: { pacienteNome: "Ana" } }),
    ).toBe("Agendamento de Ana cancelado");
    expect(msg({ tipo: "agenda_cancelada" })).toBe("Agendamento cancelado");
    expect(
      msg({
        tipo: "agenda_reagendada",
        payload: {
          pacienteNome: "Ana",
          dataAntiga: "2026-03-01",
          horarioAntigo: "08:00",
          dataNova: "2026-03-02",
          horarioNovo: "09:00",
          procedimentoNome: "X",
        },
      }),
    ).toBe(
      "Agendamento de Ana reagendado de 01/03 às 08:00 para 02/03 às 09:00 (X)",
    );
    expect(
      msg({
        tipo: "agenda_reagendada",
        payload: { pacienteNome: "Ana", dataAgendamento: "2026-03-02" },
      }),
    ).toBe("Agendamento de Ana reagendado para 02/03");
    expect(msg({ tipo: "agenda_reagendada" })).toBe("Agendamento reagendado");
    expect(
      msg({
        tipo: "SUGESTAO_PROCEDIMENTO",
        payload: { nomeSugerido: "Z", profissionalNome: "Dr" },
      }),
    ).toBe('Dr sugeriu incluir "Z" no catálogo');
    expect(
      msg({ tipo: "SUGESTAO_PROCEDIMENTO", payload: '{"nomeSugerido":"Z"}' }),
    ).toBe("Sugestão de procedimento: Z");
    expect(msg({ tipo: "SUGESTAO_PROCEDIMENTO" })).toBe(
      "Sugestão de procedimento no catálogo",
    );
  });

  it("data invalida some, tipo desconhecido e entrada vazia", () => {
    expect(
      msg({
        tipo: "paciente_confirmou",
        payload: { pacienteNome: "Ana", dataAgendamento: "ontem" },
      }),
    ).toBe("Ana confirmou presença");
    expect(msg({ tipo: "novo_tipo" })).toBe("novo_tipo");
    expect(msg({})).toBe("");
    expect(msg(null)).toBe("");
    expect(msg(undefined)).toBe("");
  });

  it("matchesChip, filterByChip e countByChip", () => {
    const itens = [
      { tipo: "agenda_cancelada" },
      { tipo: T },
      { tipo: "paciente_confirmou" },
      { tipo: "SUGESTAO_PROCEDIMENTO" },
      { tipo: "outro" },
    ];
    expect(matchesChip(null, "agenda")).toBe(false);
    expect(matchesChip({ tipo: "outro" }, undefined)).toBe(true);
    expect(matchesChip({ tipo: "outro" }, "inexistente")).toBe(true);
    expect(filterByChip(itens, "agenda")).toHaveLength(2);
    expect(filterByChip(null, "agenda")).toEqual([]);
    expect(countByChip(itens)).toEqual({
      todas: 5,
      sugestoes: 1,
      confirmacoes: 1,
      agenda: 2,
    });
    expect(countByChip(undefined)).toEqual({
      todas: 0,
      sugestoes: 0,
      confirmacoes: 0,
      agenda: 0,
    });
  });

  it("tempo relativo: faixas e bordas", () => {
    const agora = Date.parse("2026-03-05T12:00:00Z");
    const t = (s) =>
      formatarTempoRelativo(new Date(agora - s * 1000).toISOString(), agora);
    expect(t(0)).toBe("agora há pouco");
    expect(t(59)).toBe("agora há pouco");
    expect(t(60)).toBe("há 1 min");
    expect(t(3599)).toBe("há 59 min");
    expect(t(3600)).toBe("há 1 h");
    expect(t(86399)).toBe("há 23 h");
    expect(t(86400)).toBe("há 1 dias");
    expect(t(86400 * 5)).toBe("há 5 dias");
    expect(formatarTempoRelativo("", agora)).toBe("");
    expect(formatarTempoRelativo(null, agora)).toBe("");
    expect(formatarTempoRelativo("lixo", agora)).toBe("");
  });
});

describe("notificacaoFormat - grupos no fuso", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-10-01T15:00:00Z"));
  });
  afterEach(() => vi.useRealTimers());

  it("hoje, semana e anteriores; agoraMs explicito", () => {
    const f = "America/Sao_Paulo";
    expect(grupoTemporal("2026-10-01T10:00:00Z", f)).toBe("hoje");
    expect(grupoTemporal("2026-09-30T10:00:00Z", f)).toBe("semana");
    expect(grupoTemporal("2026-09-01T10:00:00Z", f)).toBe("anteriores");
    expect(
      grupoTemporal(
        "2026-09-30T10:00:00Z",
        f,
        Date.parse("2026-10-20T15:00:00Z"),
      ),
    ).toBe("anteriores");
    expect(grupoTemporal("invalida", f)).toBe("anteriores");
  });

  it("groupNotificacoes filtra por chip e agrupa", () => {
    const f = "America/Sao_Paulo";
    const itens = [
      { id: 1, tipo: "agenda_cancelada", criadoEm: "2026-10-01T10:00:00Z" },
      { id: 2, tipo: "paciente_confirmou", criadoEm: "2026-10-01T10:00:00Z" },
      { id: 3, tipo: "agenda_cancelada", criadoEm: "2026-09-01T10:00:00Z" },
    ];
    const g = groupNotificacoes(itens, "agenda", f);
    expect(g.hoje.map((n) => n.id)).toEqual([1]);
    expect(g.semana).toEqual([]);
    expect(g.anteriores.map((n) => n.id)).toEqual([3]);
  });
});
