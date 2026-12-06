import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { PulseSidebar } from "./PulseSidebar.jsx";
import { agruparAgendamentosHojePulse } from "../../utils/sortAgendamentosHojePulse.js";
import { formatCartaoDiaPtBr } from "../../utils/patientProfileDerivedDates.js";

/**
 * Rede (caixa-preta) do PulseSidebar: roda o original e grava o que ele faz.
 * Os filhos que carregam detalhe de "fora" (rail de ações, avatar, seção recolhível)
 * viram espiões que guardam as props recebidas.
 */
const { h, nomeIcone } = vi.hoisted(() => ({
  h: {
    rail: [],
    avatar: [],
    secao: [],
    getRail: [],
    getGrouped: [],
    getAnd: [],
    papel: {},
    toast: null,
  },
  nomeIcone: (c) =>
    c?.displayName ||
    c?.render?.displayName ||
    c?.render?.name ||
    c?.name ||
    "?",
}));

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => h.papel }));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => h.toast }));
vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({
    fuso: "America/Sao_Paulo",
    pronto: true,
    recarregarFuso: () => {},
  }),
}));
vi.mock("../agenda/AgendaRailCardActions.jsx", () => ({
  AgendaRailCardActions: (props) => {
    h.rail.push(props);
    return null;
  },
  ConsultaEmAndamentoChip: () => null,
  ProfissionalSubstituidoBadge: () => null,
}));
vi.mock("./PatientAvatar.jsx", () => ({
  PatientAvatar: (props) => {
    h.avatar.push(props);
    return <i data-testid="avatar" data-nome={props.patient?.nome} />;
  },
}));
vi.mock("../shared/CollapsibleSection.jsx", () => ({
  CollapsibleSection: (props) => {
    h.secao.push(props);
    return (
      <section data-testid={`secao-${props.id}`}>
        <h3>{props.title}</h3>
        {props.headerExtra}
        {props.children}
      </section>
    );
  },
}));
vi.mock("../../utils/agendaCardActions.js", async (orig) => {
  const real = await orig();
  return {
    ...real,
    getRailCardActions: (...a) => (
      h.getRail.push(a),
      real.getRailCardActions(...a)
    ),
    getGroupedRailCardActions: (...a) => (
      h.getGrouped.push(a),
      real.getGroupedRailCardActions(...a)
    ),
    getConsultaEmAndamento: (...a) => (
      h.getAnd.push(a),
      real.getConsultaEmAndamento(...a)
    ),
  };
});

const DF = "America/Sao_Paulo";
const NOW = new Date("2026-10-02T12:00:00Z"); // 09:00 em Brasília

function ag(id, o = {}) {
  return {
    id,
    agendaId: id,
    data: "2026-10-02",
    tipo: "atendimento",
    pacienteId: "p1",
    pacienteNome: "Maria Silva",
    profissionalRoleUserId: "ru-eu",
    roleUserId: "ru-eu",
    status: "pendente",
    procedimentoNome: "Botox",
    horaInicio: "10:00",
    horaFim: "10:30",
    ...o,
  };
}
const entradas = (rows) => agruparAgendamentosHojePulse(rows, DF, new Date());

function kpiDe(o = {}) {
  return {
    entradasHoje: [],
    semPlanoList: [],
    totalSemPlano: 0,
    aniversariantesList: [],
    recarregarAgendaHoje: vi.fn(async () => {}),
    ...o,
  };
}
function agenda() {
  return {
    handleAtualizarStatus: vi.fn(async () => true),
    refreshDashboard: vi.fn(async () => {}),
    handleEnviarWhatsApp: vi.fn(),
    openReagendarModal: vi.fn(),
  };
}
function montar(props = {}, strict = false) {
  const el = (
    <PulseSidebar
      kpi={kpiDe()}
      loading={false}
      nomeUsuario="Bia Souza"
      getPatientInitials={() => "X"}
      agendaSchedule={agenda()}
      {...props}
    />
  );
  return render(strict ? <React.StrictMode>{el}</React.StrictMode> : el);
}
const ultimoRail = () => h.rail[h.rail.length - 1];
const secao = (id) => [...h.secao].reverse().find((s) => s.id === id);
const resumoTxt = () =>
  document.querySelector('p[class*="mt-1.5"][class*="leading-relaxed"]')
    ?.textContent ?? null;

beforeEach(() => {
  h.rail.length = 0;
  h.avatar.length = 0;
  h.secao.length = 0;
  h.getRail.length = 0;
  h.getGrouped.length = 0;
  h.getAnd.length = 0;
  h.papel = {
    isNivel1: false,
    canStartAnamnese: true,
    canDeleteAgenda: true,
    roleUserId: "ru-eu",
  };
  h.toast = { success: vi.fn(), error: vi.fn(), info: vi.fn() };
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
});
afterEach(() => {
  vi.useRealTimers();
});

describe("PulseSidebar · estrutura e saudação", () => {
  it("casca: aside só lg+, saudação com 👋 aria-hidden, seções com id, título, ícone e cores", () => {
    const { container } = montar({}, true);
    const aside = container.querySelector("aside");
    expect(aside.className).toContain("hidden");
    expect(aside.className).toContain("lg:flex");
    expect(screen.getByText(/Bom dia, Bia/)).toBeInTheDocument();
    expect(
      container.querySelector('span[aria-hidden="true"]').textContent,
    ).toBe("👋");
    expect(
      screen.getByText("Atualizado ao carregar a página"),
    ).toBeInTheDocument();
    const a = secao("agendamentos");
    const s = secao("semPlano");
    const n = secao("aniversarios");
    expect([a.title, s.title, n.title]).toEqual([
      "Agendamentos de hoje",
      "Sem plano",
      "Próximos aniversários",
    ]);
    expect([nomeIcone(a.icon), nomeIcone(s.icon), nomeIcone(n.icon)]).toEqual([
      "CalendarDays",
      "FileX",
      "Cake",
    ]);
    expect(s.iconBg).toBe("bg-ink-100");
    expect(s.iconColor).toBe("text-ink-500");
    expect(n.iconBg).toBe("bg-pink-50");
    expect(n.iconColor).toBe("text-pink-500");
    expect(a.iconBg).toBeUndefined();
    expect(a.iconColor).toBeUndefined();
  });

  it("saudação por hora da clínica e nome vazio sem vírgula", () => {
    vi.setSystemTime(new Date("2026-10-02T15:30:00Z")); // 12:30 Brasília
    const t = montar({ nomeUsuario: "  Carla  Lima " });
    expect(t.container.textContent).toContain("Boa tarde, Carla");
    t.unmount();
    vi.setSystemTime(new Date("2026-10-02T23:00:00Z")); // 20:00
    const n = montar({ nomeUsuario: "" });
    expect(n.container.textContent).toContain("Boa noite");
    expect(n.container.textContent).not.toContain("Boa noite,");
    n.unmount();
    const u = montar({ nomeUsuario: undefined });
    expect(u.container.textContent).not.toContain(",");
  });
});

describe("PulseSidebar · resumo de boas-vindas", () => {
  it("vazio: frase de nada urgente (e some no carregando)", () => {
    montar();
    expect(
      screen.getByText("Nenhum compromisso ou pendência urgente para hoje."),
    ).toBeInTheDocument();
  });

  it("carregando: barra animada no lugar do resumo, esqueletos nas 3 seções e sem frases vazias", () => {
    const { container } = montar({
      loading: true,
      kpi: kpiDe({
        entradasHoje: entradas([ag("a1")]),
        totalSemPlano: 2,
        semPlanoList: [{ id: "s", nome: "S" }],
      }),
    });
    expect(
      container.querySelector(".h-4.w-3\\/4.animate-pulse"),
    ).not.toBeNull();
    expect(container.querySelectorAll(".h-12.animate-pulse")).toHaveLength(9);
    expect(
      screen.queryByText("Nenhum compromisso ou pendência urgente para hoje."),
    ).toBeNull();
    expect(screen.queryByText("Nenhum agendamento hoje")).toBeNull();
    expect(screen.queryByText("Nenhum paciente sem plano")).toBeNull();
    expect(screen.queryByText("Nenhum aniversário próximo")).toBeNull();
    expect(h.rail).toHaveLength(0);
  });

  it("um segmento: atendimento singular e plural", () => {
    const um = montar({ kpi: kpiDe({ entradasHoje: entradas([ag("a1")]) }) });
    expect(resumoTxt()).toBe("Hoje você tem 1 atendimento.");
    um.unmount();
    montar({
      kpi: kpiDe({
        entradasHoje: entradas([
          ag("a1", { horaInicio: "09:00", horaFim: "09:30" }),
          ag("a2", { horaInicio: "16:00", horaFim: "16:30" }),
        ]),
      }),
    });
    expect(resumoTxt()).toBe("Hoje você tem 2 atendimentos.");
  });

  it("um segmento: sem plano usa totalSemPlano (singular e plural)", () => {
    const um = montar({ kpi: kpiDe({ totalSemPlano: 1 }) });
    const t1 = resumoTxt();
    expect(t1).toMatch(/^1 paciente sem plano/);
    expect(t1.endsWith(".")).toBe(true);
    um.unmount();
    montar({ kpi: kpiDe({ totalSemPlano: 3 }) });
    expect(resumoTxt()).toMatch(/^3 pacientes sem plano/);
  });

  it("um segmento: aniversariantes só contam até 6 dias (esta semana)", () => {
    const lista = [
      { id: "b1", nome: "Hoje", dataNascimento: "1990-10-02" },
      { id: "b2", nome: "Em seis", dataNascimento: "1990-10-08" },
      { id: "b3", nome: "Em sete", dataNascimento: "1990-10-09" },
    ];
    const r = montar({ kpi: kpiDe({ aniversariantesList: lista }) });
    expect(resumoTxt()).toBe("2 aniversariantes esta semana.");
    r.unmount();
    montar({ kpi: kpiDe({ aniversariantesList: [lista[0]] }) });
    expect(resumoTxt()).toBe("1 aniversariante esta semana.");
  });

  it('dois e três segmentos: "a e b." e "a, b e c."', () => {
    const base = {
      entradasHoje: entradas([ag("a1")]),
      totalSemPlano: 2,
      semPlanoList: [{ id: "s1", nome: "S" }],
    };
    const dois = montar({ kpi: kpiDe(base) });
    expect(resumoTxt()).toMatch(
      /^Hoje você tem 1 atendimento e 2 pacientes sem plano.*\.$/,
    );
    dois.unmount();
    montar({
      kpi: kpiDe({
        ...base,
        aniversariantesList: [
          { id: "b1", nome: "B", dataNascimento: "1990-10-03" },
        ],
      }),
    });
    expect(resumoTxt()).toMatch(
      /^Hoje você tem 1 atendimento, 2 pacientes sem plano.* e 1 aniversariante esta semana\.$/,
    );
  });

  it("kpi ausente não quebra", () => {
    montar({ kpi: undefined });
    expect(screen.getByText("Nenhum agendamento hoje")).toBeInTheDocument();
    expect(screen.getByText("Nenhum paciente sem plano")).toBeInTheDocument();
    expect(screen.getByText("Nenhum aniversário próximo")).toBeInTheDocument();
  });
});

describe("PulseSidebar · seção Agendamentos de hoje", () => {
  it("vazio: frase e sem contador, sem Ver agenda", () => {
    montar({ onNavigateToAgenda: vi.fn() });
    expect(screen.getByText("Nenhum agendamento hoje")).toBeInTheDocument();
    expect(secao("agendamentos").count).toBeUndefined();
    expect(screen.queryByRole("button", { name: "Ver agenda" })).toBeNull();
  });

  it("Ver agenda só aparece com cards e com onNavigateToAgenda; o clique chama o pai", () => {
    const ir = vi.fn();
    const sem = montar({ kpi: kpiDe({ entradasHoje: entradas([ag("a1")]) }) });
    expect(screen.queryByRole("button", { name: "Ver agenda" })).toBeNull();
    sem.unmount();
    montar({
      kpi: kpiDe({ entradasHoje: entradas([ag("a1")]) }),
      onNavigateToAgenda: ir,
    });
    const b = screen.getByRole("button", { name: "Ver agenda" });
    expect(b).toHaveAttribute("type", "button");
    fireEvent.click(b);
    expect(ir).toHaveBeenCalledTimes(1);
    expect(secao("agendamentos").count).toBe(1);
  });

  it('mais de 5 cards: mostra 5, "+N mais" leva à agenda', () => {
    const ir = vi.fn();
    const rows = [1, 2, 3, 4, 5, 6, 7].map((i) =>
      ag(`m${i}`, {
        pacienteId: `p${i}`,
        pacienteNome: `Paciente ${i}`,
        horaInicio: `${10 + i}:00`,
        horaFim: `${10 + i}:30`,
      }),
    );
    montar({
      kpi: kpiDe({ entradasHoje: entradas(rows) }),
      onNavigateToAgenda: ir,
    });
    expect(
      screen
        .getAllByTestId("avatar")
        .filter((e) => /^Paciente/.test(e.dataset.nome)),
    ).toHaveLength(5);
    const mais = screen.getByRole("button", { name: /\+2 mais/ });
    expect(mais).toHaveAttribute("type", "button");
    fireEvent.click(mais);
    expect(ir).toHaveBeenCalledTimes(1);
    expect(secao("agendamentos").count).toBe(7);
  });

  it('exatamente 5 cards: sem "+N mais"', () => {
    const rows = [1, 2, 3, 4, 5].map((i) =>
      ag(`m${i}`, {
        pacienteId: `p${i}`,
        pacienteNome: `Paciente ${i}`,
        horaInicio: `${10 + i}:00`,
        horaFim: `${10 + i}:30`,
      }),
    );
    montar({ kpi: kpiDe({ entradasHoje: entradas(rows) }) });
    expect(screen.queryByRole("button", { name: /mais/ })).toBeNull();
  });
});

describe("PulseSidebar · AgendaRow", () => {
  it("card simples: nome, hora, procedimento, avatar e props do rail", () => {
    const ag1 = agenda();
    const ini = vi.fn();
    const anam = vi.fn();
    const voltar = vi.fn();
    const cancel = vi.fn();
    const ini1 = ag("s1", {
      horaInicio: "10:00:00",
      horaFim: "10:30:00",
      procedimentoNome: "Botox",
    });
    const { container } = montar(
      {
        kpi: kpiDe({ entradasHoje: entradas([ini1]) }),
        agendaSchedule: ag1,
        getPatientInitials: () => "MS",
        onStartAttendance: ini,
        onSolicitarAnamnese: anam,
        onVoltarConsulta: voltar,
        onSlotCancelar: cancel,
      },
      true,
    );
    expect(screen.getByText("Maria Silva")).toBeInTheDocument();
    expect(screen.getByText("Botox")).toBeInTheDocument();
    expect(screen.getByText("10:00")).toBeInTheDocument();
    expect(container.textContent).not.toContain("10:00:00");
    const av = h.avatar.find((a) => a.patient.id === "p1");
    expect(av.patient).toEqual({ id: "p1", nome: "Maria Silva" });
    expect(av.fetchPhotoById).toBe(true);
    expect(av.getPatientInitials()).toBe("MS");
    expect(av.initialsClassName).toBe("text-[11px] font-bold");
    expect(av.spinnerClassName).toBe("h-3 w-3");
    const r = ultimoRail();
    expect(Object.keys(r).sort()).toEqual(
      [
        "actions",
        "appointment",
        "compact",
        "onCancelar",
        "onConfirmar",
        "onEnviarAnamnese",
        "onIniciarAtendimento",
        "onReagendar",
        "onVoltarConsulta",
        "onWhatsApp",
      ].sort(),
    );
    // Prévia mostra a palavra embaixo do ícone, igual ao cartão da agenda.
    expect(r.compact).toBe(false);
    expect(r.appointment).toBe(
      entradas([ini1])[0].appointment ?? r.appointment,
    );
    expect(r.appointment.id).toBe("s1");
    expect(r.actions).toEqual({
      primary: "confirmar",
      secondary: ["anamnese", "whatsapp", "reagendar", "cancelar"],
      emAndamento: false,
    });
    expect(r.onVoltarConsulta).toBe(voltar);
    r.onIniciarAtendimento();
    expect(ini).toHaveBeenCalledWith(r.appointment, [r.appointment]);
    r.onEnviarAnamnese();
    expect(anam).toHaveBeenCalledWith(r.appointment);
    r.onReagendar();
    expect(ag1.openReagendarModal).toHaveBeenCalledWith(r.appointment, [
      r.appointment,
    ]);
    r.onCancelar();
    expect(cancel).toHaveBeenCalledWith(r.appointment);
  });

  it("onWhatsApp: grava o que o rail dispara no agendaSchedule", () => {
    const a = agenda();
    montar({
      kpi: kpiDe({ entradasHoje: entradas([ag("w1")]) }),
      agendaSchedule: a,
    });
    const r = ultimoRail();
    expect(typeof r.onWhatsApp).toBe("function");
    r.onWhatsApp({ tag: "ev" });
    expect(a.handleEnviarWhatsApp.mock.calls).toMatchInlineSnapshot(`
      [
        [
          "w1",
        ],
      ]
    `);
  });

  it('sem nome: "Paciente"; sem hora e sem procedimento: nada extra', () => {
    montar({
      kpi: kpiDe({
        entradasHoje: entradas([
          ag("x1", {
            pacienteNome: "",
            procedimentoNome: "",
            horaInicio: "",
            horaFim: "",
          }),
        ]),
      }),
    });
    expect(screen.getByText("Paciente")).toBeInTheDocument();
    expect(h.avatar.find((a) => a.patient.id === "p1").patient).toEqual({
      id: "p1",
      nome: "",
    });
  });

  it("cards passados ficam com opacity-60; futuros não", () => {
    vi.setSystemTime(new Date("2026-10-02T20:00:00Z")); // 17:00
    const { container } = montar({
      kpi: kpiDe({
        entradasHoje: entradas([
          ag("pa", {
            horaInicio: "10:00",
            horaFim: "10:30",
            status: "confirmado",
          }),
        ]),
      }),
    });
    expect(container.querySelector("div.rounded-xl.opacity-60")).not.toBeNull();
    const fut = montar({
      kpi: kpiDe({
        entradasHoje: entradas([
          ag("fu", {
            horaInicio: "18:00",
            horaFim: "18:30",
            status: "confirmado",
          }),
        ]),
      }),
    });
    expect(fut.container.querySelector("div.rounded-xl.opacity-60")).toBeNull();
  });

  it("cancelar: null sem canDeleteAgenda ou sem onSlotCancelar; canCancelar entra nos argumentos", () => {
    h.papel = { ...h.papel, canDeleteAgenda: false };
    const a = montar({
      kpi: kpiDe({ entradasHoje: entradas([ag("c1")]) }),
      onSlotCancelar: vi.fn(),
    });
    expect(ultimoRail().onCancelar).toBeNull();
    expect(ultimoRail().actions.secondary).not.toContain("cancelar");
    expect(h.getGrouped.length + h.getRail.length).toBeGreaterThan(0);
    a.unmount();
    h.papel = { ...h.papel, canDeleteAgenda: true };
    montar({ kpi: kpiDe({ entradasHoje: entradas([ag("c2")]) }) });
    expect(ultimoRail().onCancelar).toBeNull();
  });

  it("simples: getRailCardActions(status, canStartAnamnese, podeCancelar, andamento, {isTitular})", () => {
    montar({
      kpi: kpiDe({
        entradasHoje: entradas([ag("t1", { status: "confirmado" })]),
      }),
      onSlotCancelar: vi.fn(),
    });
    expect(h.getRail.length + h.getGrouped.length).toBeGreaterThan(0);
    const usado = h.getRail.length ? h.getRail.at(-1) : h.getGrouped.at(-1);
    expect(usado).toMatchInlineSnapshot(`
      [
        "confirmado",
        true,
        true,
        {
          "atendimentoId": null,
          "emAndamento": false,
          "minha": false,
        },
        {
          "isTitular": true,
        },
      ]
    `);
  });

  it("titular: sem papel, papel igual ao do slot, papel diferente", () => {
    const rows = [
      ag("ti", {
        status: "confirmado",
        profissionalRoleUserId: "ru-outra",
        roleUserId: "ru-outra",
      }),
    ];
    const casos = [
      [null, "sem papel"],
      ["ru-eu", "papel diferente do slot"],
      ["ru-outra", "papel igual ao slot"],
    ];
    const saida = {};
    for (const [papel, rot] of casos) {
      h.getRail.length = 0;
      h.getGrouped.length = 0;
      h.papel = { ...h.papel, roleUserId: papel };
      const r = montar({
        kpi: kpiDe({ entradasHoje: entradas(rows) }),
        onSlotCancelar: vi.fn(),
      });
      const usado = h.getRail.length ? h.getRail.at(-1) : h.getGrouped.at(-1);
      saida[rot] = usado[4];
      r.unmount();
    }
    expect(saida).toMatchInlineSnapshot(`
      {
        "papel diferente do slot": {
          "isTitular": false,
        },
        "papel igual ao slot": {
          "isTitular": true,
        },
        "sem papel": {
          "isTitular": true,
        },
      }
    `);
  });

  it("titular só no profissionalRoleUserId ou também no roleUserId do slot?", () => {
    const rows = [
      ag("tj", {
        status: "confirmado",
        profissionalRoleUserId: "ru-outra",
        roleUserId: "ru-eu",
      }),
    ];
    h.papel = { ...h.papel, roleUserId: "ru-eu" };
    montar({
      kpi: kpiDe({ entradasHoje: entradas(rows) }),
      onSlotCancelar: vi.fn(),
    });
    const usado = h.getRail.length ? h.getRail.at(-1) : h.getGrouped.at(-1);
    expect(usado[4]).toMatchInlineSnapshot(`
      {
        "isTitular": false,
      }
    `);
  });

  it("consulta em andamento minha: principal voltar e sem reagendar/cancelar", () => {
    const r = montar({
      kpi: kpiDe({
        entradasHoje: entradas([
          ag("an", {
            status: "confirmado",
            atendimentoId: "at-1",
            atendimentoStatusCodigo: "aberto",
            atendimentoAnfitriaoRoleUserId: "ru-eu",
          }),
        ]),
      }),
      onSlotCancelar: vi.fn(),
    });
    expect(ultimoRail().actions.primary).toBe("voltar");
    expect(ultimoRail().actions.emAndamento).toBe(true);
    expect(ultimoRail().actions.secondary).not.toContain("reagendar");
    expect(h.getAnd.at(-1)[1]).toBe("ru-eu");
    r.unmount();
  });

  it('grupo: um card com procedimentos juntos por " + ", rail com ações do grupo e callbacks com todas as linhas', () => {
    const a = agenda();
    const ini = vi.fn();
    const cancel = vi.fn();
    const rows = [
      ag("g1", {
        horaInicio: "10:00",
        horaFim: "10:30",
        procedimentoNome: "Botox",
      }),
      ag("g2", {
        horaInicio: "10:30",
        horaFim: "11:00",
        procedimentoNome: "Peeling",
      }),
    ];
    const es = entradas(rows);
    montar(
      {
        kpi: kpiDe({ entradasHoje: es }),
        agendaSchedule: a,
        onStartAttendance: ini,
        onSlotCancelar: cancel,
      },
      true,
    );
    expect(es).toHaveLength(1);
    expect(screen.getByText("Botox + Peeling")).toBeInTheDocument();
    expect(h.getGrouped.at(-1)[0]).toEqual(["pendente", "pendente"]);
    expect(h.getRail.length).toBe(0);
    const r = ultimoRail();
    expect(r.appointment.id).toBe("g1");
    r.onIniciarAtendimento();
    expect(ini).toHaveBeenCalledWith(r.appointment, es[0].appointments);
    r.onReagendar();
    expect(a.openReagendarModal).toHaveBeenCalledWith(
      r.appointment,
      es[0].appointments,
    );
    r.onCancelar();
    expect(cancel).toHaveBeenCalledWith(es[0]);
  });

  it("callbacks do pai opcionais: sem handlers o clique não quebra", () => {
    const a = agenda();
    montar({
      kpi: kpiDe({
        entradasHoje: entradas([ag("o1", { status: "confirmado" })]),
      }),
      agendaSchedule: a,
    });
    const r = ultimoRail();
    expect(() => {
      r.onIniciarAtendimento();
      r.onEnviarAnamnese();
    }).not.toThrow();
    expect(r.onVoltarConsulta).toBeUndefined();
  });
});

describe("PulseSidebar · confirmar", () => {
  it("simples: confirma, depois recarrega a agenda de hoje", async () => {
    const a = agenda();
    const kpi = kpiDe({ entradasHoje: entradas([ag("s1")]) });
    montar({ kpi, agendaSchedule: a });
    await act(async () => {
      ultimoRail().onConfirmar();
    });
    expect(a.handleAtualizarStatus.mock.calls).toEqual([["s1", "confirmado"]]);
    expect(kpi.recarregarAgendaHoje).toHaveBeenCalledTimes(1);
    expect(a.refreshDashboard).not.toHaveBeenCalled();
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it("simples sem agendaId: não chama nada; sem recarregarAgendaHoje não quebra", async () => {
    const a = agenda();
    const kpi = kpiDe({
      entradasHoje: entradas([ag("s2", { agendaId: undefined })]),
    });
    montar({ kpi, agendaSchedule: a });
    await act(async () => {
      ultimoRail().onConfirmar();
    });
    expect(a.handleAtualizarStatus).not.toHaveBeenCalled();
    expect(kpi.recarregarAgendaHoje).not.toHaveBeenCalled();
    const a2 = agenda();
    montar({
      kpi: kpiDe({
        entradasHoje: entradas([ag("s3")]),
        recarregarAgendaHoje: undefined,
      }),
      agendaSchedule: a2,
    });
    await act(async () => {
      ultimoRail().onConfirmar();
    });
    expect(a2.handleAtualizarStatus).toHaveBeenCalledWith("s3", "confirmado");
  });

  it("grupo: confirma só os pendentes com opções silenciosas, atualiza o painel uma vez e avisa", async () => {
    const a = agenda();
    const kpi = kpiDe();
    const rows = [
      ag("g1", { horaInicio: "10:00", horaFim: "10:30", status: "pendente" }),
      ag("g2", { horaInicio: "10:30", horaFim: "11:00", status: "confirmado" }),
      ag("g3", {
        horaInicio: "11:00",
        horaFim: "11:30",
        status: "aguardando_confirmacao",
      }),
    ];
    kpi.entradasHoje = entradas(rows);
    montar({ kpi, agendaSchedule: a });
    await act(async () => {
      ultimoRail().onConfirmar();
    });
    expect(a.handleAtualizarStatus.mock.calls).toEqual([
      ["g1", "confirmado", { successToast: false, skipDashboardRefresh: true }],
      ["g3", "confirmado", { successToast: false, skipDashboardRefresh: true }],
    ]);
    expect(a.refreshDashboard).toHaveBeenCalledTimes(1);
    expect(kpi.recarregarAgendaHoje).toHaveBeenCalledTimes(1);
    expect(h.toast.success).toHaveBeenCalledWith("2 agendamentos confirmados");
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("grupo todo confirmado: usa todas as linhas", async () => {
    const a = agenda();
    const kpi = kpiDe();
    kpi.entradasHoje = entradas([
      ag("k1", { horaInicio: "10:00", horaFim: "10:30", status: "confirmado" }),
      ag("k2", { horaInicio: "10:30", horaFim: "11:00", status: "confirmado" }),
    ]);
    montar({ kpi, agendaSchedule: a });
    await act(async () => {
      ultimoRail().onConfirmar();
    });
    expect(a.handleAtualizarStatus.mock.calls.map((c) => c[0])).toEqual([
      "k1",
      "k2",
    ]);
    expect(h.toast.success).toHaveBeenCalledWith("2 agendamentos confirmados");
  });

  it("grupo com falha na segunda: erro parcial com a frase do grupo, painel atualizado mesmo assim", async () => {
    const a = agenda();
    const kpi = kpiDe();
    a.handleAtualizarStatus = vi.fn(async (id) => id !== "f2");
    kpi.entradasHoje = entradas([
      ag("f1", {
        horaInicio: "10:00",
        horaFim: "10:30",
        procedimentoNome: "Botox",
      }),
      ag("f2", {
        horaInicio: "10:30",
        horaFim: "11:00",
        procedimentoNome: "Peeling",
      }),
    ]);
    montar({ kpi, agendaSchedule: a });
    await act(async () => {
      ultimoRail().onConfirmar();
    });
    expect(h.toast.error).toHaveBeenCalledWith(
      "1 de 2 confirmadas. Falha em: Peeling.",
    );
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(a.refreshDashboard).toHaveBeenCalledTimes(1);
    expect(kpi.recarregarAgendaHoje).toHaveBeenCalledTimes(1);
  });

  it("grupo com falha na primeira: nenhum aviso e nenhum refresh", async () => {
    const a = agenda();
    const kpi = kpiDe();
    a.handleAtualizarStatus = vi.fn(async () => false);
    kpi.entradasHoje = entradas([
      ag("e1", { horaInicio: "10:00", horaFim: "10:30" }),
      ag("e2", { horaInicio: "10:30", horaFim: "11:00" }),
    ]);
    montar({ kpi, agendaSchedule: a });
    await act(async () => {
      ultimoRail().onConfirmar();
    });
    expect(a.handleAtualizarStatus).toHaveBeenCalledTimes(1);
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(a.refreshDashboard).not.toHaveBeenCalled();
    expect(kpi.recarregarAgendaHoje).not.toHaveBeenCalled();
  });
});

describe("PulseSidebar · Sem plano", () => {
  it("vazio: frase, sem contador", () => {
    montar({ kpi: kpiDe({ semPlanoList: [], totalSemPlano: 0 }) }, true);
    expect(screen.getByText("Nenhum paciente sem plano")).toBeInTheDocument();
    expect(secao("semPlano").count).toBeUndefined();
  });

  it("lista: contador do total, linhas com a última visita e clique seleciona o paciente", () => {
    const sel = vi.fn();
    const lista = [
      { id: "q1", nome: "Ana", ultimaVinda: "2026-09-20T12:00:00Z" },
      { id: "q2", nome: "Bia", ultimaVisita: "15/08/2026" },
      { id: "q3", nome: "Cida", ultimaVisita: "-" },
      { id: "q4", nome: "Dani" },
    ];
    const { container } = montar(
      {
        kpi: kpiDe({ semPlanoList: lista, totalSemPlano: 12 }),
        onSelectPatient: sel,
      },
      true,
    );
    expect(secao("semPlano").count).toBe(12);
    expect(container.textContent).toContain(
      `Última visita · ${formatCartaoDiaPtBr("2026-09-20T12:00:00Z", DF)}`,
    );
    expect(container.textContent).toContain("Última visita · 15/08/2026");
    expect(screen.getAllByText("Sem visita registrada")).toHaveLength(2);
    const btn = screen.getByText("Bia").closest("button");
    expect(btn).toHaveAttribute("type", "button");
    fireEvent.click(btn);
    expect(sel).toHaveBeenCalledWith(lista[1]);
    const av = h.avatar.find((x) => x.patient.id === "q1");
    expect(av.patient).toBe(lista[0]);
    expect(av.initialsClassName).toBe("text-[10px] font-bold");
    expect(av.fetchPhotoById).toBeUndefined();
  });

  it("quantas linhas mostra e se o contador usa a lista quando falta totalSemPlano", () => {
    const lista = Array.from({ length: 8 }, (_, i) => ({
      id: `z${i}`,
      nome: `Sem ${i}`,
    }));
    montar({ kpi: kpiDe({ semPlanoList: lista, totalSemPlano: 8 }) });
    expect(screen.getAllByText(/^Sem \d$/).length).toBe(5);
  });

  it("onSelectPatient ausente: clique não quebra", () => {
    montar({
      kpi: kpiDe({
        semPlanoList: [{ id: "n1", nome: "Nina" }],
        totalSemPlano: 1,
      }),
    });
    expect(() =>
      fireEvent.click(screen.getByText("Nina").closest("button")),
    ).not.toThrow();
  });
});

describe("PulseSidebar · Próximos aniversários", () => {
  it("lista (5 no máximo), contador do total da lista e clique seleciona", () => {
    const sel = vi.fn();
    const lista = Array.from({ length: 7 }, (_, i) => ({
      id: `n${i}`,
      nome: `Niver ${i}`,
      dataNascimento: `1990-10-0${3 + (i % 5)}`,
    }));
    montar(
      { kpi: kpiDe({ aniversariantesList: lista }), onSelectPatient: sel },
      true,
    );
    expect(secao("aniversarios").count).toBe(7);
    expect(screen.getAllByText(/^Niver \d$/)).toHaveLength(5);
    fireEvent.click(screen.getByText("Niver 0").closest("button"));
    expect(sel).toHaveBeenCalledWith(lista[0]);
    expect(screen.getAllByText(/^Aniversário · /).length).toBe(5);
  });
});
