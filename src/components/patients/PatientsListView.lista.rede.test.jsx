// Rede de caixa-preta do PatientsListView (a lista inteira). Lote 10 da repescagem.
// Filhos simulados com espiões que guardam as props; a prévia (PatientPreviewPanel) é a verdadeira.
// Um único describe neste arquivo: com dois describes o Vitest dá "reading 'config'".
import React, { useEffect, useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PatientsListView } from "./PatientsListView.jsx";

const papel = vi.hoisted(() => ({
  isNivel1: false,
  canSeeProntuario: true,
  canStartAnamnese: true,
  canDeleteAgenda: true,
  canCreatePacientes: false,
  roleUserId: "ru-1",
}));
const h = vi.hoisted(() => ({
  props: {},
  cards: [],
  toasts: [],
  api: { byPaciente: null, listPaciente: null },
  calls: [],
  getRail: [],
}));
const espiao = vi.hoisted(
  () => (nome) =>
    function Espiao(props) {
      h.props[nome] = props;
      return null;
    },
);

vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => papel }));
vi.mock("../../hooks/usePapel", () => ({ usePapel: () => papel }));
vi.mock("../../hooks/useAlertasClinicos.js", () => ({
  useAlertasClinicos: () => ({
    alertasPerfil: [],
    alertasAnamnese: [],
    resumo: null,
    isLoading: false,
  }),
}));
vi.mock("../planos/usePlanosPaciente.js", () => ({
  usePlanosPaciente: () => ({ planos: [], loading: false }),
}));
vi.mock("../../hooks/usePatientProfilePhotoSrc.js", () => ({
  usePatientProfilePhotoSrc: () => ({ src: null, loading: false }),
}));
vi.mock("../hooks/useFusoClinica", () => ({
  useFusoClinica: () => ({
    fuso: "America/Sao_Paulo",
    pronto: true,
    recarregarFuso: () => {},
  }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({
    success: vi.fn(),
    info: vi.fn(),
    error: (m) => h.toasts.push(m),
  }),
}));
vi.mock("../../services/api", () => ({
  anamneseApi: {
    listPaciente: (...a) => (
      h.calls.push(["listPaciente", ...a]),
      h.api.listPaciente ? h.api.listPaciente(...a) : Promise.resolve([])
    ),
  },
  procedimentosApi: {
    byPaciente: (...a) => (
      h.calls.push(["byPaciente", ...a]),
      h.api.byPaciente ? h.api.byPaciente(...a) : Promise.resolve([])
    ),
  },
}));
vi.mock("../agenda/AgendaRailCardActions.jsx", () => ({
  AgendaRailCardActions: espiao("Rail"),
  ConsultaEmAndamentoChip: () => null,
  ProfissionalSubstituidoBadge: () => null,
}));
vi.mock("../../utils/agendaCardActions.js", async (orig) => {
  const real = await orig();
  return {
    ...real,
    getRailCardActions: (...a) => (
      h.getRail.push(a),
      real.getRailCardActions(...a)
    ),
  };
});
vi.mock("./PulseSidebar.jsx", () => ({ PulseSidebar: espiao("Pulse") }));
vi.mock("./PatientsTodayStrip.jsx", () => ({
  PatientsTodayStrip: espiao("Strip"),
}));
vi.mock("./KpiCards.jsx", () => ({ KpiCards: espiao("Kpi") }));
vi.mock("./PatientListPagination.jsx", () => ({
  PatientListPagination: espiao("Pag"),
}));
vi.mock("./PatientFiltersPopover.jsx", () => ({
  PatientFiltersPopover: espiao("Pop"),
}));
vi.mock("./PatientFiltersSheet.jsx", () => ({
  PatientFiltersSheet: espiao("Sheet"),
}));
vi.mock("./PatientActiveFilterChips.jsx", () => ({
  PatientActiveFilterChips: espiao("Chips"),
}));
vi.mock("../assinaturas/ModalEscolhaAssinatura.jsx", () => ({
  ModalEscolhaAssinatura: espiao("Escolha"),
}));
vi.mock("../anamnese/SolicitarAnamneseModal.jsx", () => ({
  SolicitarAnamneseModal: espiao("Solicitar"),
}));
vi.mock("./ProcedureTimelineBlock.jsx", async (orig) => {
  const real = await orig();
  return {
    ...real,
    ProcedureTimelinePreviewCard: (p) => {
      h.cards.push(p);
      return React.createElement(
        "div",
        { "data-testid": "card" },
        p.procedureName,
      );
    },
  };
});

const SLOT = {
  agendaId: "ag-1",
  id: "id-1",
  data: "2026-10-09",
  horaInicio: "05:00",
  horaFim: "05:30",
  status: "confirmado",
  procedimentoNome: "PN",
  catalogoProcedimentoSaudeId: "cat-1",
  planejamentoItemId: "pi-1",
  pacienteId: "p1",
  pacienteNome: "Maria",
  atendimentoId: null,
};
const OPCOES_SLOT = {
  agendaId: "ag-1",
  data: "2026-10-09",
  horaInicio: "05:00",
  fromAgendaSlot: true,
  procedimentoNome: "PN",
  catalogoProcedimentoSaudeId: "cat-1",
  planejamentoItemId: "pi-1",
  isAgendaRetorno: false,
  lote: [
    {
      agendaId: "id-1",
      procedimentoNome: "PN",
      catalogoProcedimentoSaudeId: "cat-1",
      planejamentoItemId: "pi-1",
    },
  ],
};
const KPI = { entradasHoje: [{ kind: "single", appointment: SLOT }], x: 1 };

let reg;
function props(extra = {}) {
  const r =
    (n) =>
    (...a) =>
      reg.push([n, ...a]);
  return {
    patients: [
      { id: "p1", nome: "Maria Souza", cpf: "111", telefone: "61988887777" },
      { id: "p2", nome: "Sem Cpf" },
    ],
    patientListItems: [
      { id: "p1", nome: "Maria Souza", cpf: "111" },
      { id: "p3", nome: "Joao", cpf: "333" },
    ],
    patientListMeta: { first: true, last: false, totalPages: 3, number: 1 },
    setPatientListPage: r("setPatientListPage"),
    setPatientListSortBy: r("setPatientListSortBy"),
    patientSearchQuery: "",
    setPatientSearchQuery: r("setPatientSearchQuery"),
    setSelectedPatientCpf: r("setSelectedPatientCpf"),
    irPara: r("irPara"),
    getPatientInitials: () => "X",
    onStartAttendance: r("onStartAttendance"),
    onVoltarConsulta: r("onVoltarConsulta"),
    statusPlanoFilter: "",
    setStatusPlanoFilter: r("setStatusPlanoFilter"),
    anamneseDesatualizadaFilter: false,
    setAnamneseDesatualizadaFilter: r("setAnamneseDesatualizadaFilter"),
    semAgendamentoFuturoFilter: false,
    setSemAgendamentoFuturoFilter: r("setSemAgendamentoFuturoFilter"),
    ehNovoFilter: false,
    setEhNovoFilter: r("setEhNovoFilter"),
    ehAniversarianteFilter: false,
    setEhAniversarianteFilter: r("setEhAniversarianteFilter"),
    kpi: KPI,
    kpiLoading: false,
    nomeUsuario: "Ana",
    onNavigateToAgenda: r("onNavigateToAgenda"),
    patientQuickFilter: "todos",
    setPatientQuickFilter: r("setPatientQuickFilter"),
    captureProfileNavSnapshot: r("capture"),
    clinicaInfo: { slug: "s" },
    onSlotCancelar: r("onSlotCancelar"),
    agendaSchedule: { a: 1 },
    onCreatePatient: r("onCreatePatient"),
    patientListLoading: false,
    patientListSortBy: "nome-asc",
    patientListPage: 1,
    rota: { query: {} },
    ...extra,
  };
}
const esperar = (ms = 15) =>
  act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
const abrir = (id, extra) =>
  props({ rota: { query: { resumoId: id } }, ...extra });
const so = (nome) => reg.filter((c) => c[0] === nome);

beforeEach(() => {
  reg = [];
  h.props = {};
  h.cards = [];
  h.toasts = [];
  h.calls = [];
  h.getRail = [];
  h.api.byPaciente = null;
  h.api.listPaciente = null;
  Object.assign(papel, {
    isNivel1: false,
    canSeeProntuario: true,
    canStartAnamnese: true,
    canDeleteAgenda: true,
    canCreatePacientes: false,
  });
});
afterEach(() => cleanup());

describe("PatientsListView", () => {
  it("lista fechada: título, busca, ordenação, linhas e Pulse no lugar da prévia", () => {
    render(<PatientsListView {...props({ patientSearchQuery: "ma" })} />);
    expect(screen.getByRole("heading", { name: "Pacientes" })).toBeTruthy();
    const input = screen.getByPlaceholderText(
      "Buscar por nome, CPF ou telefone…",
    );
    expect(input.value).toBe("ma");
    expect(input.getAttribute("autocomplete")).toBe("off");
    expect(input.getAttribute("type")).toBe("text");
    fireEvent.change(input, { target: { value: "zz" } });
    expect(reg).toEqual([["setPatientSearchQuery", "zz"]]);
    expect(
      screen.getByLabelText("Lista de pacientes").querySelectorAll("li"),
    ).toHaveLength(2);
    expect(screen.getByText("Maria Souza")).toBeTruthy();
    expect(screen.getByText("Joao")).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(h.props.Pulse).toBeTruthy();
    const opts = [...document.querySelectorAll("#patient-sort option")].map(
      (o) => [o.value, o.textContent],
    );
    expect(opts).toEqual([
      ["nome-asc", "Nome (A–Z)"],
      ["nome-desc", "Nome (Z–A)"],
      ["idade-asc", "Idade (menor)"],
      ["idade-desc", "Idade (maior)"],
      ["visita-desc", "Última visita (recente)"],
      ["visita-asc", "Última visita (antiga)"],
      ["birthday-asc", "Aniversário (mais próximo)"],
    ]);
  });

  it("props dos filhos: KpiCards, PatientsTodayStrip, PulseSidebar, paginação, modais", () => {
    const p = props({ patientSearchQuery: "ma" });
    render(<PatientsListView {...p} />);
    expect(h.props.Kpi).toEqual({
      kpi: KPI,
      loading: false,
      activeCard: null,
      onActivateFilter: expect.any(Function),
    });
    expect(Object.keys(h.props.Strip).sort()).toEqual([
      "kpi",
      "loading",
      "onSelectPatient",
    ]);
    expect(h.props.Strip.kpi).toBe(KPI);
    expect(h.props.Strip.loading).toBe(false);
    expect(Object.keys(h.props.Pulse).sort()).toEqual([
      "agendaSchedule",
      "getPatientInitials",
      "kpi",
      "loading",
      "nomeUsuario",
      "onNavigateToAgenda",
      "onSelectPatient",
      "onSlotCancelar",
      "onSolicitarAnamnese",
      "onStartAttendance",
      "onVoltarConsulta",
    ]);
    expect(h.props.Pulse.kpi).toBe(KPI);
    expect(h.props.Pulse.nomeUsuario).toBe("Ana");
    expect(h.props.Pulse.agendaSchedule).toBe(p.agendaSchedule);
    expect(h.props.Pulse.onNavigateToAgenda).toBe(p.onNavigateToAgenda);
    expect(h.props.Pulse.onVoltarConsulta).toBe(p.onVoltarConsulta);
    expect(h.props.Pulse.onSlotCancelar).toBe(p.onSlotCancelar);
    expect(h.props.Pulse.onStartAttendance).not.toBe(p.onStartAttendance);
    expect(h.props.Pag).toEqual({
      page: 1,
      totalPages: 3,
      loading: false,
      first: true,
      last: false,
      onPageChange: p.setPatientListPage,
    });
    expect(h.props.Escolha).toMatchObject({
      open: false,
      opcoes: { tablet: false, qrCode: true, link: true },
    });
    expect(h.props.Solicitar).toMatchObject({ open: false, payload: null });
    expect(h.props.Pop.open).toBe(false);
    expect(h.props.Sheet.open).toBe(false);
  });

  it("contexto dos filtros repassado ao popover, à folha e aos chips", () => {
    const p = props({
      patientSearchQuery: "ma",
      semAgendamentoFuturoFilter: true,
    });
    render(<PatientsListView {...p} />);
    const ctx = h.props.Chips.ctx;
    expect(ctx).toEqual({
      isSearching: true,
      patientListSortBy: "nome-asc",
      statusPlanoFilter: "",
      setStatusPlanoFilter: p.setStatusPlanoFilter,
      anamneseDesatualizadaFilter: false,
      setAnamneseDesatualizadaFilter: p.setAnamneseDesatualizadaFilter,
      semAgendamentoFuturoFilter: true,
      setSemAgendamentoFuturoFilter: p.setSemAgendamentoFuturoFilter,
      ehNovoFilter: false,
      setEhNovoFilter: p.setEhNovoFilter,
      ehAniversarianteFilter: false,
      setEhAniversarianteFilter: p.setEhAniversarianteFilter,
      quickFilter: "todos",
      setQuickFilter: p.setPatientQuickFilter,
    });
    expect(h.props.Pop.ctx).toEqual(ctx);
    expect(h.props.Sheet.ctx).toEqual(ctx);
    expect(h.props.Pop.onFilterChange).toBe(h.props.Chips.onFilterChange);
    expect(h.props.Sheet.onFilterChange).toBe(h.props.Chips.onFilterChange);
  });

  it("sem busca isSearching é falso; sem setPatientQuickFilter o contexto ganha uma função vazia", () => {
    render(
      <PatientsListView {...props({ setPatientQuickFilter: undefined })} />,
    );
    expect(h.props.Chips.ctx.isSearching).toBe(false);
    expect(typeof h.props.Chips.ctx.setQuickFilter).toBe("function");
    expect(h.props.Chips.ctx.setQuickFilter("x")).toBeUndefined();
  });

  it("botão Filtrar mostra a contagem de filtros ativos e abre o popover e a folha", () => {
    const { rerender } = render(<PatientsListView {...props()} />);
    expect(screen.getAllByLabelText("Filtrar")).toHaveLength(2);
    rerender(<PatientsListView {...props({ patientSearchQuery: "ma" })} />);
    expect(screen.getAllByLabelText("Filtrar")).toHaveLength(2);
    rerender(
      <PatientsListView {...props({ semAgendamentoFuturoFilter: true })} />,
    );
    expect(screen.getAllByLabelText("Filtrar, 1 ativos")).toHaveLength(2);
    expect(screen.getAllByText("1")).toHaveLength(2);
    rerender(<PatientsListView {...props()} />);
    fireEvent.click(screen.getAllByLabelText("Filtrar")[0]);
    expect([h.props.Pop.open, h.props.Sheet.open]).toEqual([true, false]);
    fireEvent.click(screen.getAllByLabelText("Filtrar")[1]);
    expect([h.props.Pop.open, h.props.Sheet.open]).toEqual([true, true]);
    act(() => {
      h.props.Pop.onClose();
      h.props.Sheet.onClose();
    });
    expect([h.props.Pop.open, h.props.Sheet.open]).toEqual([false, false]);
  });

  it("ordenar lista chama setPatientListSortBy nos dois seletores", () => {
    render(<PatientsListView {...props()} />);
    fireEvent.change(document.getElementById("patient-sort"), {
      target: { value: "idade-asc" },
    });
    fireEvent.change(document.getElementById("patient-sort-mobile"), {
      target: { value: "nome-desc" },
    });
    expect(reg).toEqual([
      ["setPatientListSortBy", "idade-asc"],
      ["setPatientListSortBy", "nome-desc"],
    ]);
  });

  it("Novo Paciente só aparece com permissão e chama onCreatePatient", () => {
    const { unmount } = render(<PatientsListView {...props()} />);
    expect(screen.queryByText("Novo Paciente")).toBeNull();
    unmount();
    papel.canCreatePacientes = true;
    render(<PatientsListView {...props()} />);
    const botoes = screen.getAllByText("Novo Paciente");
    expect(botoes).toHaveLength(1);
    fireEvent.click(botoes[0]);
    expect(so("onCreatePatient")).toHaveLength(1);
  });

  it('lista vazia: mensagem "Nenhum paciente encontrado"; carregando: "Carregando lista…" sem a mensagem', () => {
    const { rerender } = render(
      <PatientsListView {...props({ patientListItems: [] })} />,
    );
    expect(screen.getByText("Nenhum paciente encontrado")).toBeTruthy();
    expect(screen.queryByText("Carregando lista…")).toBeNull();
    rerender(
      <PatientsListView
        {...props({
          patientListItems: [],
          patientListLoading: true,
          kpi: undefined,
          kpiLoading: true,
        })}
      />,
    );
    expect(screen.getByText("Carregando lista…")).toBeTruthy();
    expect(screen.queryByText("Nenhum paciente encontrado")).toBeNull();
    expect(h.props.Strip.loading).toBe(true);
    expect(h.props.Strip.kpi).toBeUndefined();
    expect(h.props.Pag.loading).toBe(true);
  });

  it("sem patientListMeta a paginação recebe uma meta vazia", () => {
    render(<PatientsListView {...props({ patientListMeta: undefined })} />);
    expect(h.props.Pag).toMatchObject({
      page: 0,
      totalPages: 0,
      first: true,
      last: true,
    });
  });

  describe("filtros dos cartões de KPI", () => {
    it("onFilterChange: ativa o cartão devolvido pelo resolvedor e não mexe na página", () => {
      render(
        <PatientsListView
          {...props({
            patientSearchQuery: "ma",
            semAgendamentoFuturoFilter: true,
          })}
        />,
      );
      act(() => {
        h.props.Pop.onFilterChange({ id: "novos" }, true);
      });
      expect(h.props.Kpi.activeCard).toBeNull();
      act(() => {
        h.props.Pop.onFilterChange({ id: "novos" }, false);
      });
      expect(h.props.Kpi.activeCard).toBe("risco");
      act(() => {
        h.props.Pop.onFilterChange(undefined, undefined);
      });
      expect(h.props.Kpi.activeCard).toBeNull();
      expect(so("setPatientListPage")).toHaveLength(0);
    });

    it('"ativos" limpa todos os filtros; de novo desativa sem tocar nos filtros', () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Kpi.onActivateFilter("ativos");
      });
      expect(reg).toEqual([
        ["setStatusPlanoFilter", ""],
        ["setAnamneseDesatualizadaFilter", false],
        ["setSemAgendamentoFuturoFilter", false],
        ["setEhNovoFilter", false],
        ["setEhAniversarianteFilter", false],
        ["setPatientQuickFilter", "todos"],
      ]);
      expect(h.props.Kpi.activeCard).toBe("ativos");
      reg.length = 0;
      act(() => {
        h.props.Kpi.onActivateFilter("ativos");
      });
      expect(reg).toEqual([]);
      expect(h.props.Kpi.activeCard).toBeNull();
    });

    it('cartão "novos" limpa e liga ehNovo; clicar de novo desliga e desativa o cartão', () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Kpi.onActivateFilter("novos");
      });
      expect(reg.at(-1)).toEqual(["setEhNovoFilter", true]);
      expect(reg).toHaveLength(7);
      expect(h.props.Kpi.activeCard).toBe("novos");
      reg.length = 0;
      act(() => {
        h.props.Kpi.onActivateFilter("novos");
      });
      expect(reg).toEqual([["setEhNovoFilter", false]]);
      expect(h.props.Kpi.activeCard).toBeNull();
    });

    it('cartões "aniversariantes" e "risco" ligam o filtro próprio', () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Kpi.onActivateFilter("aniversariantes");
      });
      expect(reg.at(-1)).toEqual(["setEhAniversarianteFilter", true]);
      expect(h.props.Kpi.activeCard).toBe("aniversariantes");
      reg.length = 0;
      act(() => {
        h.props.Kpi.onActivateFilter("risco");
      });
      expect(reg.at(-1)).toEqual(["setSemAgendamentoFuturoFilter", true]);
      expect(h.props.Kpi.activeCard).toBe("risco");
    });
  });

  describe("abrir o resumo (openPatientPreview / mesmoId)", () => {
    it("clicar na linha guarda o CPF e põe ?resumo=<id> no endereço", () => {
      render(<PatientsListView {...props()} />);
      fireEvent.click(screen.getByText("Joao"));
      expect(reg).toEqual([
        ["setSelectedPatientCpf", "333"],
        ["irPara", "/pacientes?resumo=p3"],
      ]);
    });

    it("paciente sem CPF ou sem id não abre nada", () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Pulse.onSelectPatient({ id: "p5", nome: "SemCpf" });
      });
      act(() => {
        h.props.Pulse.onSelectPatient({ cpf: "5" });
      });
      expect(reg).toEqual([]);
    });

    it("a sidebar abre o resumo pelo paciente; a faixa de hoje só pelo agendamento", () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Pulse.onSelectPatient({
          id: "p1",
          nome: "Maria Souza",
          cpf: "111",
        });
      });
      expect(reg).toEqual([
        ["setSelectedPatientCpf", "111"],
        ["irPara", "/pacientes?resumo=p1"],
      ]);
      reg.length = 0;
      act(() => {
        h.props.Strip.onSelectPatient({
          id: "p1",
          nome: "Maria Souza",
          cpf: "111",
        });
      });
      act(() => {
        h.props.Strip.onSelectPatient({
          ...SLOT,
          pacienteId: "zz",
          pacienteNome: "Fulano",
        });
      });
      expect(reg).toEqual([]);
      act(() => {
        h.props.Strip.onSelectPatient(SLOT);
      });
      expect(reg).toEqual([
        ["setSelectedPatientCpf", "111"],
        ["irPara", "/pacientes?resumo=p1"],
      ]);
    });

    it("a rota com resumoId abre dois diálogos (celular e gaveta), troca Pulse por Strip e trava a rolagem", async () => {
      const { unmount } = render(<PatientsListView {...abrir("p1")} />);
      await esperar();
      const dialogs = screen.getAllByRole("dialog");
      expect(dialogs).toHaveLength(2);
      dialogs.forEach((d) => {
        expect(d.getAttribute("aria-label")).toBe("Resumo do paciente");
        expect(d.getAttribute("aria-modal")).toBe("true");
      });
      expect(
        screen
          .getAllByRole("heading", { name: "Maria Souza" })
          .map((e) => e.id),
      ).toEqual(["", "patient-detail-title"]);
      expect(h.props.Pulse).toBeUndefined();
      expect(h.props.Strip).toBeTruthy();
      expect(document.body.style.overflow).toBe("hidden");
      unmount();
      expect(document.body.style.overflow).toBe("");
    });

    it("a linha do resumo aparece marcada (aria-pressed) na lista", () => {
      render(<PatientsListView {...abrir("p3")} />);
      const marcado = screen.getAllByRole("button", { pressed: true });
      expect(marcado).toHaveLength(1);
      expect(marcado[0].textContent).toContain("Joao");
    });

    it("resumoId que não está nas listas não abre nada", () => {
      render(<PatientsListView {...abrir("p9")} />);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it('resumoId de paciente só em "patients" (fora da página da lista) abre', async () => {
      render(<PatientsListView {...abrir("p2")} />);
      await esperar();
      expect(screen.getAllByRole("dialog")).toHaveLength(2);
    });

    it("paciente vindo da sidebar e fora da lista abre pela semente e fecha ao fechar", () => {
      const p = props();
      const { rerender } = render(<PatientsListView {...p} />);
      act(() => {
        h.props.Pulse.onSelectPatient({ id: "p9", nome: "Ze", cpf: "999" });
      });
      expect(reg).toEqual([
        ["setSelectedPatientCpf", "999"],
        ["irPara", "/pacientes?resumo=p9"],
      ]);
      rerender(
        <PatientsListView {...p} rota={{ query: { resumoId: "p9" } }} />,
      );
      expect(screen.getAllByRole("dialog")).toHaveLength(2);
      expect(screen.getAllByText("Ze")).toHaveLength(2);
      fireEvent.click(screen.getAllByLabelText("Fechar painel")[0]);
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("a prévia da lista não leva slot de agendamento (sem trilho) e entrega o resto das ações", async () => {
      render(<PatientsListView {...abrir("p1")} />);
      await esperar();
      expect(h.props.Rail).toBeUndefined();
      expect(screen.queryByText("Agendamento de Hoje")).toBeNull();
      expect(screen.getAllByTitle("Ver Perfil")).toHaveLength(2);
    });
  });

  describe("closeDetail", () => {
    it("botão Fechar painel, fundo e Esc limpam o CPF e voltam a /pacientes", async () => {
      render(<PatientsListView {...abrir("p1")} />);
      await esperar();
      fireEvent.click(screen.getAllByLabelText("Fechar painel")[0]);
      expect(reg).toEqual([
        ["setSelectedPatientCpf", null],
        ["irPara", "/pacientes"],
      ]);
      reg.length = 0;
      fireEvent.click(screen.getAllByLabelText("Fechar resumo do paciente")[0]);
      expect(reg).toEqual([
        ["setSelectedPatientCpf", null],
        ["irPara", "/pacientes"],
      ]);
      reg.length = 0;
      fireEvent.keyDown(window, { key: "Escape" });
      expect(reg).toEqual([
        ["setSelectedPatientCpf", null],
        ["irPara", "/pacientes"],
      ]);
      reg.length = 0;
      fireEvent.keyDown(window, { key: "Enter" });
      expect(reg).toEqual([]);
    });

    it("com outros parâmetros na rota, o fechamento zera todos e vai a /pacientes", async () => {
      render(
        <PatientsListView
          {...props({ rota: { query: { resumoId: "p1", q: "x", page: "2" } } })}
        />,
      );
      await esperar();
      fireEvent.click(screen.getAllByLabelText("Fechar painel")[0]);
      expect(reg).toEqual([
        ["setSelectedPatientCpf", null],
        ["irPara", "/pacientes"],
      ]);
    });

    it("Esc sem resumo aberto não faz nada", () => {
      render(<PatientsListView {...props()} />);
      fireEvent.keyDown(window, { key: "Escape" });
      expect(reg).toEqual([]);
    });
  });

  describe("procedimentos da prévia (procedimentosApi.byPaciente)", () => {
    const casos = [
      [
        "array",
        () => Promise.resolve([{ id: "x1", procedimentoNome: "A1" }]),
        ["A1", "A1"],
        0,
        0,
      ],
      [
        "{content}",
        () =>
          Promise.resolve({ content: [{ id: "x2", procedimentoNome: "A2" }] }),
        [],
        0,
        2,
      ],
      [
        "{data}",
        () => Promise.resolve({ data: [{ id: "x3", procedimentoNome: "A3" }] }),
        [],
        0,
        2,
      ],
      ["null", () => Promise.resolve(null), [], 0, 2],
      ["erro", () => Promise.reject(new Error("falha")), [], 0, 2],
      ["pendente", () => new Promise(() => {}), [], 2, 0],
    ];
    it.each(casos)(
      "resposta %s",
      async (_n, resp, nomes, carregando, vazio) => {
        h.api.byPaciente = resp;
        render(<PatientsListView {...abrir("p1")} />);
        expect(screen.queryAllByText("Carregando procedimentos…")).toHaveLength(
          2,
        );
        await esperar();
        expect(h.cards.map((c) => c.procedureName)).toEqual(nomes);
        expect(screen.queryAllByText("Carregando procedimentos…")).toHaveLength(
          carregando,
        );
        expect(
          screen.queryAllByText("Nenhum procedimento registrado"),
        ).toHaveLength(vazio);
        expect(h.calls).toEqual([
          ["byPaciente", "p1"],
          ["listPaciente", "p1"],
        ]);
      },
    );

    it("sem permissão de prontuário o aviso limitado aparece nos dois painéis", async () => {
      papel.canSeeProntuario = false;
      render(<PatientsListView {...abrir("p1")} />);
      await esperar();
      expect(screen.getAllByText("Visualização Limitada")).toHaveLength(2);
      expect(h.cards).toHaveLength(0);
    });

    it("trocar de paciente busca de novo; fechar não busca; resposta atrasada do anterior é ignorada", async () => {
      const pend = {};
      h.api.byPaciente = (id) =>
        new Promise((res) => {
          pend[id] = res;
        });
      const p = abrir("p1");
      const { rerender } = render(<PatientsListView {...p} />);
      rerender(
        <PatientsListView {...p} rota={{ query: { resumoId: "p3" } }} />,
      );
      await act(async () => {
        pend.p3([{ id: "x3", procedimentoNome: "DoP3" }]);
        await new Promise((r) => setTimeout(r, 10));
      });
      await act(async () => {
        pend.p1([{ id: "x1", procedimentoNome: "DoP1" }]);
        await new Promise((r) => setTimeout(r, 10));
      });
      expect([...new Set(h.cards.map((c) => c.procedureName))]).toEqual([
        "DoP3",
      ]);
      rerender(<PatientsListView {...p} rota={{ query: {} }} />);
      expect(h.calls).toEqual([
        ["byPaciente", "p1"],
        ["listPaciente", "p1"],
        ["byPaciente", "p3"],
        ["listPaciente", "p3"],
      ]);
      rerender(
        <PatientsListView {...p} rota={{ query: { resumoId: "p1" } }} />,
      );
      expect(screen.getAllByText("Carregando procedimentos…")).toHaveLength(2);
    });

    it("a prévia recebe as props do paciente, de início e de carregamento", async () => {
      h.api.byPaciente = () =>
        Promise.resolve([
          { id: "x1", procedimentoNome: "A1", profissionalNome: "Dra" },
        ]);
      const p = abrir("p1");
      render(<PatientsListView {...p} />);
      await esperar();
      fireEvent.click(screen.getAllByTitle("Ver Perfil")[1]);
      expect(reg).toContainEqual(["capture", "111"]);
      expect(reg).toContainEqual(["irPara", "/pacientes/p1"]);
      expect(h.cards.at(-1)).toMatchObject({
        procedureName: "A1",
        professionalName: "Dra",
        depth: 0,
      });
    });
  });

  describe("Iniciar Atendimento na prévia da lista", () => {
    it("fica desabilitado enquanto a lista de anamneses carrega e libera depois (sucesso ou erro)", async () => {
      let resolver;
      h.api.listPaciente = () =>
        new Promise((r) => {
          resolver = r;
        });
      const { unmount } = render(<PatientsListView {...abrir("p1")} />);
      expect(
        screen.getAllByTitle("Iniciar Atendimento").map((b) => b.disabled),
      ).toEqual([true, true]);
      await act(async () => {
        resolver([]);
        await new Promise((r) => setTimeout(r, 10));
      });
      expect(
        screen.getAllByTitle("Iniciar Atendimento").map((b) => b.disabled),
      ).toEqual([false, false]);
      unmount();
      h.api.listPaciente = () => Promise.reject(new Error("x"));
      render(<PatientsListView {...abrir("p1")} />);
      await esperar();
      expect(
        screen.getAllByTitle("Iniciar Atendimento").map((b) => b.disabled),
      ).toEqual([false, false]);
    });

    it("com a anamnese liberada o clique manda o paciente da lista e opções vazias", async () => {
      const p = abrir("p1");
      render(<PatientsListView {...p} />);
      await esperar();
      fireEvent.click(screen.getAllByTitle("Iniciar Atendimento")[1]);
      expect(so("onStartAttendance")).toEqual([
        [
          "onStartAttendance",
          { id: "p1", nome: "Maria Souza", cpf: "111" },
          {},
        ],
      ]);
    });
  });

  describe("handleStartAttendanceFromSlot (Pulse.onStartAttendance)", () => {
    it('acha o paciente completo em "patients" e manda as opções exatas do slot', () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Pulse.onStartAttendance(SLOT, [SLOT]);
      });
      expect(reg).toEqual([
        [
          "onStartAttendance",
          {
            id: "p1",
            nome: "Maria Souza",
            cpf: "111",
            telefone: "61988887777",
          },
          OPCOES_SLOT,
        ],
      ]);
    });

    it("sem linhas, o lote é só o próprio slot", () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Pulse.onStartAttendance(SLOT, null);
      });
      act(() => {
        h.props.Pulse.onStartAttendance(SLOT, []);
      });
      expect(so("onStartAttendance").map((c) => c[2])).toEqual([
        OPCOES_SLOT,
        OPCOES_SLOT,
      ]);
    });

    it("paciente só na página da lista também é achado", () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Pulse.onStartAttendance(
          { ...SLOT, pacienteId: "p3", pacienteNome: "Joao" },
          null,
        );
      });
      expect(reg).toEqual([
        [
          "onStartAttendance",
          { id: "p3", nome: "Joao", cpf: "333" },
          OPCOES_SLOT,
        ],
      ]);
    });

    it("slot de paciente desconhecido, ainda que o nome bata, não inicia nada e não avisa", () => {
      render(<PatientsListView {...props()} />);
      act(() => {
        h.props.Pulse.onStartAttendance(
          { ...SLOT, pacienteId: "xx", pacienteNome: "Joao" },
          [],
        );
      });
      act(() => {
        h.props.Pulse.onStartAttendance({
          id: "p1",
          nome: "Maria Souza",
          cpf: "111",
        });
      });
      expect(reg).toEqual([]);
      expect(h.toasts).toEqual([]);
    });
  });

  describe("Solicitar anamnese (handleSolicitarAnamnese e modais)", () => {
    const pedir = (a) =>
      act(() => {
        h.props.Pulse.onSolicitarAnamnese(a);
      });

    it("sem identificar o paciente avisa por toast", () => {
      render(<PatientsListView {...props()} />);
      pedir({ pacienteNome: "Fulano" });
      expect(h.toasts).toEqual([
        "Não foi possível identificar o paciente deste agendamento.",
      ]);
      expect(h.props.Escolha.open).toBe(false);
    });

    it("sem o identificador (slug) da clínica avisa por toast", () => {
      render(<PatientsListView {...props({ clinicaInfo: null })} />);
      pedir({ pacienteId: "p1" });
      expect(h.toasts).toEqual([
        "Para enviar a anamnese, primeiro configure o identificador (slug) da clínica em Configurações > Anamnese.",
      ]);
      expect(h.props.Escolha.open).toBe(false);
    });

    it("paciente conhecido: abre a escolha com o payload do cadastro", () => {
      render(<PatientsListView {...props()} />);
      pedir({ pacienteId: "p1" });
      expect(h.props.Escolha.open).toBe(true);
      expect(h.props.Solicitar.payload).toEqual({
        pacienteId: "p1",
        telefonePaciente: "61988887777",
        pacienteNome: "Maria Souza",
        pacienteCpf: "111",
      });
      expect(h.props.Solicitar.open).toBe(false);
    });

    it("paciente fora das listas usa os dados do agendamento", () => {
      render(<PatientsListView {...props()} />);
      pedir({
        pacienteId: "zz",
        pacienteNome: "Fulano",
        pacienteTelefone: "1",
        pacienteCpf: "9",
      });
      expect(h.props.Solicitar.payload).toEqual({
        pacienteId: "zz",
        telefonePaciente: "1",
        pacienteNome: "Fulano",
        pacienteCpf: "9",
      });
    });

    it("escolhas: WhatsApp, QR, cancelar, concluir e fechar", () => {
      render(<PatientsListView {...props()} />);
      pedir({ pacienteId: "p1" });
      act(() => {
        h.props.Escolha.onSelectLink();
      });
      expect([h.props.Escolha.open, h.props.Solicitar.open]).toEqual([
        false,
        true,
      ]);
      expect(h.props.Solicitar.escolha).toEqual({
        metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
        canalCodigo: "WHATSAPP",
      });
      act(() => {
        h.props.Solicitar.onCancelar();
      });
      expect([h.props.Escolha.open, h.props.Solicitar.open]).toEqual([
        true,
        false,
      ]);
      expect(h.props.Solicitar.payload.escolha).toBeUndefined();
      act(() => {
        h.props.Escolha.onSelectQrCode();
      });
      expect([h.props.Escolha.open, h.props.Solicitar.open]).toEqual([
        false,
        true,
      ]);
      expect(h.props.Solicitar.escolha).toEqual({
        metodoCodigo: "DISPOSITIVO_PROPRIO_LOCAL",
        canalCodigo: null,
      });
      act(() => {
        h.props.Solicitar.onConcluido();
      });
      expect([h.props.Solicitar.open, h.props.Solicitar.payload]).toEqual([
        false,
        null,
      ]);
      pedir({ pacienteId: "p1" });
      act(() => {
        h.props.Escolha.onClose();
      });
      expect([h.props.Escolha.open, h.props.Solicitar.payload]).toEqual([
        false,
        null,
      ]);
    });

    it("WhatsApp sem telefone avisa e mantém a escolha aberta", () => {
      render(<PatientsListView {...props()} />);
      pedir({ pacienteId: "zz" });
      act(() => {
        h.props.Escolha.onSelectLink();
      });
      expect(h.toasts).toEqual(["Paciente sem telefone cadastrado."]);
      expect(h.props.Escolha.open).toBe(true);
    });
  });

  describe("agendamento escolhido na tira de hoje vira o slot da prévia", () => {
    const ag = (id, ini, extra = {}) => ({
      ...SLOT,
      agendaId: id,
      id,
      horaInicio: ini,
      procedimentoNome: `P${id}`,
      ...extra,
    });
    const A = ag("a1", "05:00:00");
    const B = ag("a2", "05:30:00");
    const C = ag("a3", "16:00:00");
    const rotaFora = {};
    function Pagina({ entradas }) {
      const [rota, setRota] = useState({ query: {} });
      useEffect(() => {
        rotaFora.mudar = setRota;
      }, []);
      const p = props({
        kpi: { entradasHoje: entradas },
        rota,
        irPara: (u) => {
          const m = /resumo=([^&]+)/.exec(u);
          setRota({ query: m ? { resumoId: m[1] } : {} });
        },
      });
      return <PatientsListView {...p} />;
    }
    const entradasPadrao = [
      {
        kind: "group",
        data: A.data,
        horaInicio: A.horaInicio,
        horaFim: B.horaFim,
        appointments: [A, B],
      },
      { kind: "single", appointment: C },
    ];
    const escolher = async (appointment) => {
      act(() => {
        h.props.Strip.onSelectPatient(appointment);
      });
      await esperar();
    };

    it("o slot é o agendamento recebido; sem escolha pela tira não há trilho", async () => {
      render(<Pagina entradas={entradasPadrao} />);
      await escolher(A);
      expect(h.props.Rail.appointment.agendaId).toBe("a1");
      expect(screen.getAllByText("Agendamento de Hoje")).toHaveLength(2);
      expect(h.props.Rail.actions).toEqual({
        primary: "iniciar",
        secondary: ["anamnese", "whatsapp", "reagendar", "cancelar"],
        emAndamento: false,
      });
    });

    it("Iniciar leva só as agendas do card do slot (grupo inteiro, sem as 16:00)", async () => {
      const { unmount } = render(<Pagina entradas={entradasPadrao} />);
      await escolher(A);
      fireEvent.click(screen.getAllByTitle("Iniciar Atendimento")[0]);
      const opcoes = reg.find((c) => c[0] === "onStartAttendance")[2];
      expect(opcoes).toMatchObject({
        agendaId: "a1",
        data: "2026-10-09",
        horaInicio: "05:00:00",
        fromAgendaSlot: true,
        procedimentoNome: "Pa1",
        isAgendaRetorno: false,
      });
      expect(opcoes.lote.map((l) => l.agendaId)).toEqual(["a1", "a2"]);
      unmount();
      reg.length = 0;
      render(<Pagina entradas={entradasPadrao} />);
      await escolher(C);
      fireEvent.click(screen.getAllByTitle("Iniciar Atendimento")[0]);
      expect(
        reg
          .find((c) => c[0] === "onStartAttendance")[2]
          .lote.map((l) => l.agendaId),
      ).toEqual(["a3"]);
    });

    it("a data do agendamento não importa (ontem e amanhã também viram slot)", async () => {
      render(
        <Pagina
          entradas={[
            {
              kind: "single",
              appointment: ag("o1", "05:00:00", { data: "2020-01-01" }),
            },
          ]}
        />,
      );
      await escolher(ag("o1", "05:00:00", { data: "2020-01-01" }));
      expect(h.props.Rail.appointment.agendaId).toBe("o1");
    });

    it("agendamento de paciente desconhecido não abre nem monta trilho", async () => {
      render(<Pagina entradas={entradasPadrao} />);
      await escolher(ag("x1", "05:00:00", { pacienteId: "p9" }));
      expect(h.props.Rail).toBeUndefined();
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    it("agendamento já em atendimento: trilho sem ação principal", async () => {
      const iniciado = ag("i1", "05:00:00", {
        status: "em_atendimento",
        atendimentoId: "at1",
      });
      render(<Pagina entradas={[{ kind: "single", appointment: iniciado }]} />);
      await escolher(iniciado);
      expect(h.props.Rail.actions).toEqual({
        primary: null,
        secondary: ["anamnese", "whatsapp", "reagendar"],
        emAndamento: false,
      });
      expect(h.getRail.at(-1)[0]).toBe("em_atendimento");
    });

    it("isTitular: verdadeiro sem profissional no slot ou com o próprio; falso com outro", async () => {
      render(<Pagina entradas={entradasPadrao} />);
      for (const [extra, esperado] of [
        [{}, true],
        [{ profissionalRoleUserId: "ru-1" }, true],
        [{ profissionalRoleUserId: "ru-9" }, false],
        [{ profissionalRoleUserId: "ru-9", roleUserId: "ru-1" }, false],
        [{ roleUserId: "ru-8" }, true],
      ]) {
        h.getRail = [];
        await escolher(ag("a1", "05:00:00", extra));
        expect(h.getRail.at(-1)[4]).toEqual({ isTitular: esperado });
        fireEvent.click(screen.getAllByLabelText("Fechar painel")[0]);
        await esperar();
      }
    });

    it("escolher outro agendamento com a prévia aberta troca o slot", async () => {
      render(<Pagina entradas={entradasPadrao} />);
      await escolher(A);
      await escolher(C);
      expect(h.props.Rail.appointment.agendaId).toBe("a3");
    });

    it("fechar, abrir pela linha da lista ou trocar de paciente limpa o slot", async () => {
      render(<Pagina entradas={entradasPadrao} />);
      await escolher(A);
      fireEvent.click(screen.getAllByLabelText("Fechar painel")[0]);
      await esperar();
      h.props.Rail = undefined;
      fireEvent.click(screen.getByText("Maria Souza"));
      await esperar();
      expect(screen.getAllByRole("dialog")).toHaveLength(2);
      expect(h.props.Rail).toBeUndefined();
      await escolher(A);
      expect(h.props.Rail.appointment.agendaId).toBe("a1");
      h.props.Rail = undefined;
      fireEvent.click(screen.getAllByText("Joao")[0]);
      await esperar();
      expect(h.props.Rail).toBeUndefined();
      act(() => {
        rotaFora.mudar({ query: { resumoId: "p1" } });
      });
      await esperar();
      expect(h.props.Rail).toBeUndefined();
    });
  });
});
