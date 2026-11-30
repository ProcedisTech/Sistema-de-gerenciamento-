import { createElement } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";

/**
 * REDE do AgendaDashboard (caixa-preta): filhos pesados simulados, capturam as props que recebem.
 * Observa texto, chamadas a agenda/api/toast/callbacks e valores. Nada de texto longo copiado.
 */
const h = vi.hoisted(() => ({
  cap: {},
  desktop: { v: true },
  papel: { v: {} },
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
  api: { get: vi.fn() },
  org: { slug: "" },
}));

const grava = (nome, props) => {
  h.cap[nome] = props;
  return props;
};

vi.mock("./AgendaTopbar.jsx", () => ({
  AgendaTopbar: (p) => (grava("topbar", p), null),
}));
vi.mock("./AgendaControlStrip.jsx", () => ({
  AgendaControlStrip: (p) => (grava("strip", p), null),
}));
vi.mock("./AgendaCalendarGrid.jsx", () => ({
  AgendaCalendarGrid: (p) => (
    grava("grid", p),
    createElement("div", null, "GRADE-MES")
  ),
}));
vi.mock("./AgendaCalendarSkeleton.jsx", () => ({
  AgendaCalendarSkeleton: () => createElement("div", null, "ESQUELETO"),
}));
vi.mock("./AgendaDaySheet.jsx", () => ({
  AgendaDaySheet: (p) => (grava("sheet", p), null),
}));
vi.mock("./AgendaWeekStrip.jsx", () => ({
  AgendaWeekStrip: (p) => (grava("weekStrip", p), null),
}));
vi.mock("./AgendaKbdHint.jsx", () => ({ AgendaKbdHint: () => null }));
vi.mock("./WeekTimeGrid", () => ({
  WeekTimeGrid: (p) => (
    grava("week", p),
    createElement("div", null, "GRADE-SEMANA")
  ),
}));
vi.mock("./AgendaWeekSlotDetailModal.jsx", () => ({
  AgendaWeekSlotDetailModal: (p) => {
    grava("detalhe", p);
    return p.target
      ? createElement("div", null, "DETALHE", p.renderSlotActions(p.target))
      : null;
  },
}));
vi.mock("./AgendaSummaryEntryCard.jsx", () => ({
  AgendaSummaryEntryCard: (p) => (
    grava("cartao", p),
    createElement("div", null, "CARTAO-RESUMO")
  ),
}));
vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({ orgSlug: h.org.slug }),
}));
vi.mock("../../contexts/OrgContext.jsx", () => ({
  useOrg: () => ({ orgSlug: h.org.slug }),
}));
vi.mock("./AgendaSlotActions.jsx", () => ({
  default: (p) => (grava("acoes", p), createElement("div", null, "ACOES")),
}));
vi.mock("./AgendaAdvanceConfirmModal.jsx", () => ({
  AgendaAdvanceConfirmModal: (p) => (grava("avanco", p), null),
}));
vi.mock("./AgendaNovoChoiceModal.jsx", () => ({
  AgendaNovoChoiceModal: (p) => (grava("novo", p), null),
}));
vi.mock("../assinaturas/ModalEscolhaAssinatura.jsx", () => ({
  ModalEscolhaAssinatura: (p) => (grava("escolha", p), null),
}));
vi.mock("../anamnese/SolicitarAnamneseModal.jsx", () => ({
  SolicitarAnamneseModal: (p) => (grava("solicitar", p), null),
}));
vi.mock("./AgendaDayRail.jsx", () => ({
  AgendaDayRail: (p) => {
    if (!p.compact) grava("rail", p);
    return createElement("i", { "data-rail": p.compact ? "c" : "d" });
  },
}));
vi.mock("../../rotas/NaoEncontrado.jsx", () => ({
  default: () => createElement("div", null, "NAO-ENCONTRADO"),
}));
vi.mock("../../services/api.js", () => ({
  agendasApi: { get: (...a) => h.api.get(...a) },
}));
vi.mock("./useAgendaPage", () => ({ formatLongDate: (iso) => String(iso) }));
vi.mock("./hooks/useAgendaKeyboardShortcuts.js", () => ({
  useAgendaKeyboardShortcuts: (o) => {
    h.cap.atalhos = o;
  },
}));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));
vi.mock("../../hooks/useMediaQuery.js", () => ({
  useMediaQuery: () => h.desktop.v,
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => h.toast }));
vi.mock("../../hooks/usePapel.js", () => ({ usePapel: () => h.papel.v }));

const { AgendaDashboard } = await import("./AgendaDashboard.jsx");

const apptA = {
  id: "a1",
  agendaId: "a1",
  status: "pendente",
  tipo: "atendimento",
  data: "2026-11-26",
  horaInicio: "09:00",
  duracaoMin: 30,
  pacienteId: "p1",
  pacienteNome: "Ana Souza",
  procedimentoNome: "Limpeza",
};
const apptB = { ...apptA, id: "a2", agendaId: "a2", horaInicio: "09:30" };
const unico = (a) => ({ kind: "single", appointment: a });
const grupo = (...as) => ({ kind: "group", appointments: as });

function agendaBase(extra) {
  return {
    viewMode: "list",
    loading: false,
    isNivel1: false,
    error: null,
    groupedAppointments: [],
    appointments: [apptA],
    selectedDayAppointments: [apptA],
    filteredWeekGridAppointments: [],
    weekGridAppointments: [],
    todayIso: "2026-11-26",
    selectedDay: "2026-11-26",
    nowMinutes: 600,
    weekDayIsos: [],
    appointmentsByDate: {},
    statusFilters: [],
    statusFilterCounts: {},
    weekRangeLabel: "SEMANA-X",
    monthLabel: "MES-X",
    daySheetOpen: false,
    equipeList: [],
    closeDaySheet: vi.fn(),
    selectDay: vi.fn(),
    setViewMode: vi.fn(),
    goToToday: vi.fn(),
    syncWeekFromSelection: vi.fn(),
    goWeekPrev: vi.fn(),
    goWeekNext: vi.fn(),
    goPrevMonth: vi.fn(),
    goNextMonth: vi.fn(),
    openCreateModal: vi.fn(),
    openBloqueioModal: vi.fn(),
    openCreateModalAtSlot: vi.fn(),
    handleAtualizarStatus: vi.fn(() => Promise.resolve(true)),
    handleMarcarNaoCompareceu: vi.fn(() => Promise.resolve(true)),
    handleEnviarWhatsApp: vi.fn(() => Promise.resolve(true)),
    handleReagendar: vi.fn(() => Promise.resolve(true)),
    handleRemoverBloqueio: vi.fn(),
    updateStatus: vi.fn(),
    refreshDashboard: vi.fn(),
    ...extra,
  };
}

function montar({ agenda, props, papel } = {}) {
  h.papel.v = { canDeleteAgenda: true, roleUserId: "ru-eu", ...papel };
  const a = agendaBase(agenda);
  const cb = {
    onStartAttendance: vi.fn(),
    onVoltarConsulta: vi.fn(),
    onSlotCancelar: vi.fn(),
    onSlotReagendar: vi.fn(),
    onAbrirDetalhe: vi.fn(),
    onFecharDetalhe: vi.fn(),
  };
  const r = render(
    createElement(AgendaDashboard, {
      agenda: a,
      patients: [{ id: "p1", nome: "Ana Souza" }],
      ...cb,
      ...props,
    }),
  );
  return { a, cb, ...r };
}

beforeEach(() => {
  h.cap = {};
  h.desktop.v = true;
  h.toast.success.mockClear();
  h.toast.error.mockClear();
  h.api.get.mockReset();
  h.org.slug = "";
  vi.spyOn(window, "alert").mockImplementation(() => {});
});

describe("AgendaDashboard rede: estrutura da tela", () => {
  it("mostra o erro da agenda e passa nome da clínica e do profissional ao topo", () => {
    montar({
      agenda: { error: "Falha ao carregar" },
      props: { clinicaNome: "Clin X", profissionalNome: "Dra Y" },
    });
    expect(screen.getByText("Falha ao carregar")).toBeInTheDocument();
    expect(h.cap.topbar).toMatchObject({
      clinicaNome: "Clin X",
      profissionalNome: "Dra Y",
      viewMode: "list",
    });
  });

  it("padrões: clínica Procedi e profissional vazio", () => {
    montar();
    expect(h.cap.topbar).toMatchObject({
      clinicaNome: "Procedi",
      profissionalNome: "",
    });
  });

  it("carregando mostra o esqueleto; modo grade mostra a grade do mês sem cabeçalho de navegação", () => {
    const { unmount } = montar({ agenda: { loading: true } });
    expect(screen.getByText("ESQUELETO")).toBeInTheDocument();
    unmount();
    montar({ agenda: { viewMode: "grid" } });
    expect(screen.getByText("GRADE-MES")).toBeInTheDocument();
    expect(screen.queryByLabelText("Mês anterior")).not.toBeInTheDocument();
    expect(h.cap.grid.showNovoButton).toBe(true);
  });

  it("modo semana: título e botões chamam a semana anterior/próxima; mostra a grade da semana", () => {
    const { a } = montar({ agenda: { viewMode: "semana" } });
    expect(screen.getByText("SEMANA-X")).toBeInTheDocument();
    expect(screen.getByText("GRADE-SEMANA")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Semana anterior"));
    fireEvent.click(screen.getByLabelText("Próxima semana"));
    expect(a.goWeekPrev).toHaveBeenCalledTimes(1);
    expect(a.goWeekNext).toHaveBeenCalledTimes(1);
    expect(h.cap.week.onClickEmptySlot).toBeTypeOf("function");
  });

  it("modo lista: título do mês e botões de mês anterior/próximo", () => {
    const { a } = montar();
    expect(screen.getByText("MES-X")).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText("Mês anterior"));
    fireEvent.click(screen.getByLabelText("Próximo mês"));
    expect(a.goPrevMonth).toHaveBeenCalledTimes(1);
    expect(a.goNextMonth).toHaveBeenCalledTimes(1);
  });

  it("trocar o modo no topo fecha o detalhe aberto por endereço e repassa o modo", () => {
    h.api.get.mockReturnValue(new Promise(() => {}));
    const { a, cb } = montar({ props: { agendaIdAlvo: "zz" } });
    h.cap.topbar.onChangeViewMode("grid");
    expect(cb.onFecharDetalhe).toHaveBeenCalledTimes(1);
    expect(a.setViewMode).toHaveBeenCalledWith("grid");
  });

  it("trocar o modo sem detalhe aberto não chama onFecharDetalhe", () => {
    const { a, cb } = montar();
    h.cap.topbar.onChangeViewMode("semana");
    expect(cb.onFecharDetalhe).not.toHaveBeenCalled();
    expect(a.setViewMode).toHaveBeenCalledWith("semana");
  });

  it("botão Novo: abre a escolha; escolher agendamento/bloqueio usa o dia selecionado e fecha", () => {
    const { a } = montar();
    fireEvent.click(screen.getByLabelText("Novo"));
    expect(h.cap.novo.open).toBe(true);
    act(() => h.cap.novo.onEscolherAgendamento());
    expect(a.openCreateModal).toHaveBeenCalledWith("2026-11-26");
    expect(h.cap.novo.open).toBe(false);
    fireEvent.click(screen.getByLabelText("Novo"));
    act(() => h.cap.novo.onEscolherBloqueio());
    expect(a.openBloqueioModal).toHaveBeenCalledWith("2026-11-26");
    expect(h.cap.novo.open).toBe(false);
    fireEvent.click(screen.getByLabelText("Novo"));
    act(() => h.cap.novo.onClose());
    expect(h.cap.novo.open).toBe(false);
  });

  it("nível 1 e folha do dia aberta escondem o botão Novo", () => {
    const { unmount } = montar({ agenda: { isNivel1: true } });
    expect(screen.queryByLabelText("Novo")).not.toBeInTheDocument();
    unmount();
    montar({ agenda: { daySheetOpen: true } });
    expect(screen.queryByLabelText("Novo")).not.toBeInTheDocument();
  });

  it("mobile: folha do dia recebe open e fecha pela agenda; desktop com folha aberta a fecha sozinho", () => {
    h.desktop.v = false;
    const { a, unmount } = montar({ agenda: { daySheetOpen: true } });
    expect(h.cap.sheet.open).toBe(true);
    h.cap.sheet.onClose();
    expect(a.closeDaySheet).toHaveBeenCalledTimes(1);
    unmount();
    h.desktop.v = true;
    const m = montar({ agenda: { daySheetOpen: true } });
    expect(m.a.closeDaySheet).toHaveBeenCalled();
  });

  it("seleção de dia na faixa da semana: no mobile abre a folha, no desktop não", () => {
    h.desktop.v = false;
    const m = montar();
    h.cap.weekStrip.onSelectDay("2026-11-27");
    expect(m.a.selectDay).toHaveBeenLastCalledWith("2026-11-27", true);
    m.unmount();
    h.desktop.v = true;
    const d = montar();
    h.cap.weekStrip.onSelectDay("2026-11-27");
    expect(d.a.selectDay).toHaveBeenLastCalledWith("2026-11-27", false);
  });

  it("atalhos de teclado: habilitados no desktop; novo abre a escolha e passa a bloquear", () => {
    const m = montar();
    expect(h.cap.atalhos.enabled).toBe(true);
    expect(h.cap.atalhos.blocked).toBe(false);
    expect(h.cap.atalhos.onPrevMonth).toBe(m.a.goPrevMonth);
    expect(h.cap.atalhos.onNextMonth).toBe(m.a.goNextMonth);
    expect(h.cap.atalhos.onToday).toBe(m.a.goToToday);
    act(() => h.cap.atalhos.onNewAppointment());
    expect(h.cap.novo.open).toBe(true);
    expect(h.cap.atalhos.blocked).toBe(true);
    m.unmount();
    montar({ agenda: { modalMode: "criar" } });
    expect(h.cap.atalhos.blocked).toBe(true);
  });

  it("atalho de novo não abre no nível 1; bloqueio externo bloqueia os atalhos", () => {
    montar({ agenda: { isNivel1: true }, props: { shortcutsBlocked: true } });
    act(() => h.cap.atalhos.onNewAppointment());
    expect(h.cap.novo.open).toBe(false);
    expect(h.cap.atalhos.blocked).toBe(true);
  });

  it("faixa de controle: repassa filtros e a próxima consulta de hoje", () => {
    const futura = {
      ...apptA,
      id: "f",
      horaInicio: "15:00",
      status: "confirmado",
    };
    montar({
      agenda: {
        appointments: [apptA, futura],
        statusFilters: ["x"],
        nowMinutes: 700,
      },
    });
    expect(h.cap.strip.statusFilters).toEqual(["x"]);
    expect(h.cap.strip.nextAppointment?.id).toBe("f");
  });

  it("o trilho recebe o conjunto de props esperado (chaves) e o dia selecionado", () => {
    montar();
    expect(Object.keys(h.cap.rail).sort()).toMatchInlineSnapshot(`
      [
        "advanceOfferByAgendaId",
        "appointments",
        "cardRefs",
        "clinicaHorarios",
        "compactActions",
        "dense",
        "isNivel1",
        "listRef",
        "onAdvanceClick",
        "onCancelar",
        "onCheckIn",
        "onConfirmar",
        "onEnviarAnamnese",
        "onIniciarAtendimento",
        "onNovoClick",
        "onOpenSlotDetail",
        "onReagendar",
        "onRemoverBloqueio",
        "onWhatsApp",
        "selectedDay",
        "showProfissional",
        "submittingRemoverBloqueioId",
        "todayIso",
      ]
    `);
    expect(h.cap.rail.selectedDay).toBe("2026-11-26");
    expect(h.cap.rail.dense).toBe(true);
  });
});

describe("AgendaDashboard rede: ações do trilho", () => {
  it("confirmar: um único chama a agenda; vários pendentes confirmam em lote e avisam", async () => {
    const { a } = montar();
    await act(async () => {
      await h.cap.rail.onConfirmar(unico(apptA));
    });
    expect(a.handleAtualizarStatus).toHaveBeenCalledWith("a1", "confirmado");
    a.handleAtualizarStatus.mockClear();
    await act(async () => {
      await h.cap.rail.onConfirmar(grupo(apptA, apptB));
    });
    expect(a.handleAtualizarStatus).toHaveBeenCalledTimes(2);
    expect(a.handleAtualizarStatus).toHaveBeenCalledWith("a1", "confirmado", {
      successToast: false,
      skipDashboardRefresh: true,
    });
    expect(a.refreshDashboard).toHaveBeenCalled();
    expect(h.toast.success).toHaveBeenCalledWith("2 agendamentos confirmados");
  });

  it("confirmar em lote com falha parcial avisa erro e não avisa sucesso", async () => {
    const { a } = montar();
    a.handleAtualizarStatus.mockImplementation((id) =>
      Promise.resolve(id === "a1"),
    );
    await act(async () => {
      await h.cap.rail.onConfirmar(grupo(apptA, apptB));
    });
    expect(h.toast.success).not.toHaveBeenCalled();
    expect(h.toast.error).toHaveBeenCalledTimes(1);
    expect(String(h.toast.error.mock.calls[0][0]).length).toBeGreaterThan(0);
  });

  it("WhatsApp: um agendamento chama a agenda; lote avisa quantos foram gerados", async () => {
    const { a } = montar();
    await act(async () => {
      await h.cap.rail.onWhatsApp(unico(apptA));
    });
    expect(a.handleEnviarWhatsApp).toHaveBeenCalledWith(
      "a1",
      "confirmacao_24h",
    );
    a.handleEnviarWhatsApp.mockClear();
    await act(async () => {
      await h.cap.rail.onWhatsApp(grupo(apptA, apptB));
    });
    expect(a.handleEnviarWhatsApp).toHaveBeenCalledTimes(2);
    expect(h.toast.success).toHaveBeenCalledWith(
      "WhatsApp gerado para 2 agendamentos",
    );
  });

  it("reagendar e cancelar do trilho entregam a linha (ou o alvo) aos callbacks da página", () => {
    const { cb } = montar();
    h.cap.rail.onReagendar(unico(apptA));
    expect(cb.onSlotReagendar).toHaveBeenCalledTimes(1);
    const chaves = Object.keys(h.cap.rail).filter((k) => /cancel/i.test(k));
    expect(chaves.length).toBe(1);
    h.cap.rail[chaves[0]](unico(apptA));
    expect(cb.onSlotCancelar).toHaveBeenCalledTimes(1);
  });

  it("remover bloqueio do trilho é o da agenda", () => {
    const { a } = montar();
    expect(h.cap.rail.onRemoverBloqueio).toBe(a.handleRemoverBloqueio);
    expect(h.cap.rail.onAdvanceClick).toBeTypeOf("function");
  });

  it("check-in: pendente confirma; tudo confirmado inicia o atendimento; vazio não faz nada", async () => {
    const { a, cb } = montar();
    await act(async () => {
      h.cap.rail.onCheckIn(unico(apptA));
    });
    expect(a.handleAtualizarStatus).toHaveBeenCalledWith("a1", "confirmado");
    h.cap.rail.onCheckIn(unico({ ...apptA, status: "confirmado" }));
    expect(cb.onStartAttendance).toHaveBeenCalledTimes(1);
    h.cap.rail.onCheckIn(null);
    h.cap.rail.onCheckIn({ kind: "group", appointments: [] });
    expect(cb.onStartAttendance).toHaveBeenCalledTimes(1);
  });

  it("iniciar atendimento: pendente confirma; cancelado reagenda; bloqueio e vazio não fazem nada", async () => {
    const { a, cb } = montar();
    h.cap.rail.onIniciarAtendimento(unico(apptA));
    await waitFor(() =>
      expect(a.updateStatus).toHaveBeenCalledWith(apptA, "confirmado"),
    );
    h.cap.rail.onIniciarAtendimento(unico({ ...apptA, status: "cancelado" }));
    expect(cb.onSlotReagendar).toHaveBeenCalledTimes(1);
    h.cap.rail.onIniciarAtendimento(
      unico({ ...apptA, tipo: "bloqueio", status: "confirmado" }),
    );
    h.cap.rail.onIniciarAtendimento({ kind: "group", appointments: [] });
    expect(cb.onStartAttendance).not.toHaveBeenCalled();
  });

  it("iniciar atendimento em lote pendente confirma todos e avisa", async () => {
    const { a } = montar();
    await act(async () => {
      h.cap.rail.onIniciarAtendimento(grupo(apptA, apptB));
    });
    await waitFor(() =>
      expect(h.toast.success).toHaveBeenCalledWith(
        "2 agendamentos confirmados",
      ),
    );
    expect(a.handleAtualizarStatus).toHaveBeenCalledTimes(2);
  });

  it("iniciar atendimento com paciente cadastrado: envia os dados do slot", () => {
    const { cb } = montar();
    const conf = {
      ...apptA,
      status: "confirmado",
      catalogoProcedimentoSaudeId: "cat-9",
      tipoProcedimentoCodigo: "RETORNO",
      planejamentoItemId: "pl1",
    };
    h.cap.rail.onIniciarAtendimento(unico(conf));
    expect(cb.onStartAttendance).toHaveBeenCalledTimes(1);
    const [pac, dados] = cb.onStartAttendance.mock.calls[0];
    expect(pac).toMatchObject({ id: "p1" });
    expect(dados).toMatchObject({
      procedimentoNome: "Limpeza",
      agendaId: "a1",
      catalogoProcedimentoSaudeId: "cat-9",
      data: "2026-11-26",
      horaInicio: "09:00",
      fromAgendaSlot: true,
      tipoProcedimentoCodigo: "RETORNO",
      isAgendaRetorno: true,
      planejamentoItemId: "pl1",
      procedimentoFeitoOrigemId: null,
    });
  });

  it("iniciar atendimento sem paciente cadastrado mostra o aviso de vínculo", () => {
    const { cb } = montar({ props: { patients: [] } });
    h.cap.rail.onIniciarAtendimento(unico({ ...apptA, status: "confirmado" }));
    expect(cb.onStartAttendance).not.toHaveBeenCalled();
    expect(window.alert).toHaveBeenCalledTimes(1);
    expect(String(window.alert.mock.calls[0][0])).toMatch(/vincule/);
  });
});

describe("AgendaDashboard rede: avanço de horário", () => {
  it("clique de avanço abre a confirmação; confirmar reagenda e fecha só se deu certo", async () => {
    const { a } = montar();
    act(() =>
      h.cap.rail.onAdvanceClick(apptA, { targetHoraInicio: "08:30:00" }),
    );
    expect(h.cap.avanco.appointment).toBe(apptA);
    expect(h.cap.avanco.targetHoraInicio).toBe("08:30:00");
    await act(async () => {
      await h.cap.avanco.onConfirm();
    });
    expect(a.handleReagendar).toHaveBeenCalledTimes(1);
    const [id, corpo, opts] = a.handleReagendar.mock.calls[0];
    expect(id).toBe("a1");
    expect(corpo).toMatchObject({
      novaData: "2026-11-26",
      novaHoraInicio: "08:30:00",
      novaHoraFim: "09:00:00",
    });
    expect(String(corpo.observacao)).toMatch(/^Adiantado/);
    expect(opts).toEqual({
      successToast: "Consulta adiantada. Lembre-se de avisar o paciente.",
    });
    expect(h.cap.avanco.appointment).toBeUndefined();
  });

  it("se o reagendamento falha a confirmação continua aberta; fechar limpa", async () => {
    const { a } = montar();
    a.handleReagendar.mockResolvedValue(false);
    act(() => h.cap.rail.onAdvanceClick(apptB, { targetHoraInicio: "09:00" }));
    await act(async () => {
      await h.cap.avanco.onConfirm();
    });
    expect(h.cap.avanco.appointment).toBe(apptB);
    expect(a.handleReagendar.mock.calls[0][1]).toMatchObject({
      novaHoraFim: "09:30:00",
    });
    act(() => h.cap.avanco.onClose());
    expect(h.cap.avanco.appointment).toBeUndefined();
  });

  it("oferta sem horário é ignorada; confirmar sem pendência não chama a agenda", async () => {
    const { a } = montar();
    act(() => h.cap.rail.onAdvanceClick(apptA, {}));
    expect(h.cap.avanco.appointment).toBeUndefined();
    await act(async () => {
      await h.cap.avanco.onConfirm();
    });
    expect(a.handleReagendar).not.toHaveBeenCalled();
  });

  it("nível 1 desliga o avanço no trilho; duração ausente assume 45 minutos", async () => {
    const n1 = montar({ agenda: { isNivel1: true } });
    expect(h.cap.rail.onAdvanceClick).toBeNull();
    n1.unmount();
    const { a } = montar();
    act(() =>
      h.cap.rail.onAdvanceClick(
        { ...apptA, duracaoMin: undefined },
        { targetHoraInicio: "10:00" },
      ),
    );
    await act(async () => {
      await h.cap.avanco.onConfirm();
    });
    expect(a.handleReagendar.mock.calls[0][1].novaHoraFim).toBe("10:45:00");
  });
});

describe("AgendaDashboard rede: detalhe da semana e endereço", () => {
  it("link direto fora da semana: busca o item, seleciona o dia sem abrir folha e leva à semana", async () => {
    h.api.get.mockResolvedValue({
      id: "x1",
      dataAgendamento: "2026-11-27",
      horaInicio: "10:00:00",
    });
    const { a } = montar({ props: { agendaIdAlvo: "x1" } });
    await waitFor(() => expect(a.setViewMode).toHaveBeenCalledWith("semana"));
    expect(h.api.get).toHaveBeenCalledWith("x1");
    expect(a.selectDay).toHaveBeenCalledWith("2026-11-27", false);
    expect(screen.queryByText("NAO-ENCONTRADO")).not.toBeInTheDocument();
  });

  it("link direto com resposta vazia ou erro: vai para hoje e mostra não encontrado", async () => {
    h.api.get.mockResolvedValue(null);
    const a1 = montar({ props: { agendaIdAlvo: "x2" } });
    await waitFor(() =>
      expect(screen.getByText("NAO-ENCONTRADO")).toBeInTheDocument(),
    );
    expect(a1.a.goToToday).toHaveBeenCalled();
    expect(a1.a.setViewMode).not.toHaveBeenCalled();
    a1.unmount();
    h.api.get.mockRejectedValue(new Error("x"));
    const a2 = montar({ props: { agendaIdAlvo: "x3" } });
    await waitFor(() =>
      expect(screen.getByText("NAO-ENCONTRADO")).toBeInTheDocument(),
    );
    expect(a2.a.goToToday).toHaveBeenCalled();
  });

  it("item já presente na semana carregada não consulta a api", () => {
    montar({
      props: { agendaIdAlvo: "a1" },
      agenda: { viewMode: "semana", weekGridAppointments: [apptA] },
    });
    expect(h.api.get).not.toHaveBeenCalled();
    expect(h.cap.detalhe.target).toBeTruthy();
  });

  it("abrir detalhe de um slot da semana avisa o id; fechar chama o callback", () => {
    const { cb } = montar({
      agenda: { viewMode: "semana", filteredWeekGridAppointments: [apptA] },
    });
    h.cap.week.onOpenSlotDetail(unico(apptA));
    expect(cb.onAbrirDetalhe).toHaveBeenCalledWith("a1");
    h.cap.detalhe.onClose();
    expect(cb.onFecharDetalhe).toHaveBeenCalledTimes(1);
  });

  it("horário vazio na semana abre a criação no slot e fecha o detalhe se houver endereço", () => {
    const { a, cb } = montar({
      agenda: { viewMode: "semana", weekGridAppointments: [apptA] },
      props: { agendaIdAlvo: "a1" },
    });
    h.cap.week.onClickEmptySlot("2026-11-27", "10:00");
    expect(a.openCreateModalAtSlot).toHaveBeenCalledWith("2026-11-27", "10:00");
    expect(cb.onFecharDetalhe).toHaveBeenCalledTimes(1);
  });

  it("nível 1 na semana: sem clique em horário vazio, sem avanço e sem remover bloqueio", () => {
    montar({ agenda: { viewMode: "semana", isNivel1: true } });
    expect(h.cap.week.onClickEmptySlot).toBeNull();
    expect(h.cap.week.onAdvanceClick).toBeNull();
    expect(h.cap.week.onRemoverBloqueio).toBeNull();
  });

  it("principal do detalhe: com pendência não fecha o detalhe; sem pendência fecha antes", () => {
    const { a, cb } = montar({
      agenda: { viewMode: "semana", weekGridAppointments: [apptA] },
      props: { agendaIdAlvo: "a1" },
    });
    h.cap.detalhe.onPrimary(unico(apptA));
    expect(cb.onFecharDetalhe).not.toHaveBeenCalled();
    expect(a.updateStatus).toHaveBeenCalledWith(apptA, "confirmado");
    h.cap.detalhe.onPrimary(unico({ ...apptA, status: "cancelado" }));
    expect(cb.onFecharDetalhe).toHaveBeenCalledTimes(1);
    expect(cb.onSlotReagendar).toHaveBeenCalledTimes(1);
  });
});

describe("AgendaDashboard rede: botões de ação do slot", () => {
  const abrir = (extra, props, papel) =>
    montar({
      agenda: { viewMode: "semana", weekGridAppointments: [apptA], ...extra },
      props: { agendaIdAlvo: "a1", ...props },
      papel,
    });
  const chaveNc = () =>
    Object.keys(h.cap.acoes).find((k) => /compareceu/i.test(k));

  it("um agendamento: realizado, não compareceu, WhatsApp e remover bloqueio chamam a agenda", async () => {
    const { a } = abrir();
    expect(screen.getByText("ACOES")).toBeInTheDocument();
    expect(h.cap.acoes.agenda).toBe(apptA);
    expect(h.cap.acoes.disabled).toBe(false);
    await act(async () => {
      await h.cap.acoes.onMarcarRealizado();
    });
    expect(a.handleAtualizarStatus).toHaveBeenCalledWith("a1", "realizado");
    expect(chaveNc()).toBeTruthy();
    await act(async () => {
      await h.cap.acoes[chaveNc()]();
    });
    expect(a.handleMarcarNaoCompareceu).toHaveBeenCalledWith("a1");
    await act(async () => {
      await h.cap.acoes.onEnviarWhatsApp();
    });
    expect(a.handleEnviarWhatsApp).toHaveBeenCalledWith(
      "a1",
      "confirmacao_24h",
    );
    h.cap.acoes.onRemoverBloqueio();
    expect(a.handleRemoverBloqueio).toHaveBeenCalledWith(apptA);
  });

  it("reagendar e cancelar fecham o detalhe e entregam o agendamento", () => {
    const { cb } = abrir();
    expect(h.cap.acoes.canCancelar).toBe(true);
    h.cap.acoes.onReagendar();
    expect(cb.onFecharDetalhe).toHaveBeenCalledTimes(1);
    expect(cb.onSlotReagendar).toHaveBeenCalledWith(apptA);
    h.cap.acoes.onCancelar();
    expect(cb.onFecharDetalhe).toHaveBeenCalledTimes(2);
    expect(cb.onSlotCancelar).toHaveBeenCalledWith(apptA);
  });

  it("sem permissão de excluir: canCancelar falso e sem ação de cancelar", () => {
    abrir({}, {}, { canDeleteAgenda: false });
    expect(h.cap.acoes.canCancelar).toBe(false);
    expect(h.cap.acoes.onCancelar ?? null).toBeNull();
  });

  it("nível 1 desabilita as ações", () => {
    abrir({ isNivel1: true });
    expect(h.cap.acoes.disabled).toBe(true);
  });

  it("grupo: realizado, não compareceu e WhatsApp agem em lote e avisam com a contagem", async () => {
    const g = {
      id: "a1",
      kind: "group",
      appointments: [apptA, apptB],
      data: "2026-11-26",
    };
    const { a } = abrir({ weekGridAppointments: [g] });
    await act(async () => {
      await h.cap.acoes.onMarcarRealizado();
    });
    expect(a.handleAtualizarStatus).toHaveBeenCalledWith("a1", "realizado", {
      successToast: false,
      skipDashboardRefresh: true,
    });
    expect(a.handleAtualizarStatus).toHaveBeenCalledWith("a2", "realizado", {
      successToast: false,
      skipDashboardRefresh: true,
    });
    expect(h.toast.success).toHaveBeenCalledWith(
      "2 agendamentos marcados como realizados",
    );
    await act(async () => {
      await h.cap.acoes[chaveNc()]();
    });
    expect(a.handleMarcarNaoCompareceu).toHaveBeenCalledWith("a2", {
      successToast: false,
      skipDashboardRefresh: true,
    });
    expect(h.toast.success).toHaveBeenCalledWith(
      "2 agendamentos marcados como não compareceu",
    );
    await act(async () => {
      await h.cap.acoes.onEnviarWhatsApp();
    });
    expect(h.toast.success).toHaveBeenCalledWith(
      "WhatsApp gerado para 2 agendamentos",
    );
  });

  it("chaves das ações do slot (impressão digital do contrato)", () => {
    abrir();
    expect(Object.keys(h.cap.acoes).sort()).toMatchInlineSnapshot(`
      [
        "agenda",
        "canCancelar",
        "disabled",
        "onCancelar",
        "onEnviarAnamnese",
        "onEnviarWhatsApp",
        "onMarcarNaoCompareceu",
        "onMarcarRealizado",
        "onReagendar",
        "onRemoverBloqueio",
      ]
    `);
  });
});

describe("AgendaDashboard rede: pedido de anamnese", () => {
  const pegar = () => {
    montar({
      agenda: { viewMode: "semana", weekGridAppointments: [apptA] },
      props: { agendaIdAlvo: "a1" },
    });
    return h.cap.acoes.onEnviarAnamnese;
  };

  it("o botão de anamnese existe nas ações do slot", () => {
    expect(pegar()).toBeTypeOf("function");
  });

  it("sem identificador (slug) da clínica avisa erro e não abre a escolha nem a solicitação", () => {
    const fn = pegar();
    const pac = {
      id: "p1",
      pacienteId: "p1",
      whatsapp: "11999990000",
      nome: "Ana",
    };
    act(() => fn(pac, pac));
    expect(h.toast.error).toHaveBeenCalledTimes(1);
    expect(String(h.toast.error.mock.calls[0][0])).toMatch(
      /^Para enviar a anamnese/,
    );
    expect(h.cap.escolha.open).toBe(false);
    expect(h.cap.solicitar.payload ?? null).toBeNull();
  });

  it("escolha por QR sem solicitação pendente fecha a escolha e não abre a solicitação", () => {
    pegar();
    act(() => h.cap.escolha.onSelectQrCode());
    expect(h.cap.escolha.open).toBe(false);
    expect(h.cap.solicitar.open).toBe(false);
    expect(h.cap.escolha.opcoes).toEqual({
      tablet: false,
      qrCode: true,
      link: true,
    });
  });

  it("link por WhatsApp sem solicitação (sem telefone) avisa erro e mantém a escolha", () => {
    pegar();
    act(() => h.cap.escolha.onSelectLink());
    expect(h.toast.error).toHaveBeenCalledWith(
      "Paciente sem telefone cadastrado.",
    );
    expect(h.cap.solicitar.open).toBe(false);
  });

  it("cancelar a solicitação volta à escolha; fechar a escolha e concluir limpam a solicitação", () => {
    pegar();
    act(() => h.cap.solicitar.onCancelar());
    expect(h.cap.escolha.open).toBe(true);
    act(() => h.cap.escolha.onClose());
    expect(h.cap.escolha.open).toBe(false);
    act(() => h.cap.solicitar.onConcluido());
    act(() => h.cap.solicitar.onClose());
    expect(h.cap.solicitar.open).toBe(false);
  });
});

const dia = { date: "2026-11-27", items: [apptA, apptB] };

describe("AgendaDashboard rede: resumo do dia (lista)", () => {
  const abrirResumo = (extra, props) => {
    const m = montar({
      agenda: { groupedAppointments: [dia], ...extra },
      props,
    });
    fireEvent.click(screen.getByText("2026-11-27"));
    return m;
  };

  it("lista vazia mostra a mensagem; clicar no dia seleciona sem folha e abre o resumo com título e contagem", () => {
    const v = montar();
    expect(screen.getByText("Nenhum agendamento no mês.")).toBeInTheDocument();
    v.unmount();
    const { a } = abrirResumo();
    expect(a.selectDay).toHaveBeenCalledWith("2026-11-27", false);
    expect(screen.getByLabelText("Fechar resumo do dia")).toBeInTheDocument();
    expect(screen.getAllByText("2026-11-27").length).toBeGreaterThan(1);
    expect(screen.getByText(/neste dia/)).toBeInTheDocument();
  });

  it("o cartão do resumo recebe as props (impressão digital das chaves) e as ofertas de avanço", () => {
    abrirResumo();
    expect(screen.getAllByText("CARTAO-RESUMO").length).toBeGreaterThan(0);
    expect(Object.keys(h.cap.cartao).sort()).toMatchInlineSnapshot(`
      [
        "advanceOffer",
        "entry",
        "isNivel1",
        "onAdvanceClick",
        "onAgendarNesteHorario",
        "onPrimary",
        "renderSlotActions",
      ]
    `);
    expect(h.cap.cartao.advanceOffer ?? null).toBeNull();
    expect(h.cap.cartao.onAdvanceClick).toBeTypeOf("function");
    expect(h.cap.cartao.onAgendarNesteHorario).toBeTypeOf("function");
  });

  it("o cartão: principal fecha o resumo e age; agendar neste horário fecha e cria no slot", () => {
    const { a } = abrirResumo();
    act(() => h.cap.cartao.onPrimary(unico(apptA)));
    expect(a.updateStatus).toHaveBeenCalledWith(apptA, "confirmado");
    expect(
      screen.queryByLabelText("Fechar resumo do dia"),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("2026-11-27"));
    act(() => h.cap.cartao.onAgendarNesteHorario("2026-11-27", "10:00"));
    expect(a.openCreateModalAtSlot).toHaveBeenCalledWith("2026-11-27", "10:00");
    expect(
      screen.queryByLabelText("Fechar resumo do dia"),
    ).not.toBeInTheDocument();
  });

  it("o cartão no nível 1: sem avanço; botão X fecha o resumo", () => {
    abrirResumo({ isNivel1: true });
    expect(h.cap.cartao.onAdvanceClick ?? null).toBeNull();
    fireEvent.click(screen.getByLabelText("Fechar resumo do dia"));
    expect(
      screen.queryByLabelText("Fechar resumo do dia"),
    ).not.toBeInTheDocument();
  });

  it("as ações do cartão são as do slot (renderSlotActions)", () => {
    abrirResumo();
    expect(h.cap.cartao.renderSlotActions).toBeTypeOf("function");
    render(h.cap.cartao.renderSlotActions(unico(apptA)));
    expect(h.cap.acoes.agenda).toBe(apptA);
  });
});

describe("AgendaDashboard rede: consulta em andamento", () => {
  const emAnd = (anfitriao) => ({
    ...apptA,
    status: "confirmado",
    atendimentoStatusCodigo: "aberto",
    atendimentoId: 77,
    atendimentoAnfitriaoRoleUserId: anfitriao,
  });

  it("minha: iniciar e check-in voltam à mesma consulta, sem confirmar nem abrir outra", () => {
    const { a, cb } = montar();
    h.cap.rail.onIniciarAtendimento(unico(emAnd("ru-eu")));
    expect(cb.onVoltarConsulta).toHaveBeenCalledWith("77");
    h.cap.rail.onCheckIn(unico(emAnd("ru-eu")));
    expect(cb.onVoltarConsulta).toHaveBeenCalledTimes(2);
    expect(cb.onStartAttendance).not.toHaveBeenCalled();
    expect(a.updateStatus).not.toHaveBeenCalled();
    expect(a.handleAtualizarStatus).not.toHaveBeenCalled();
  });

  it("de outra pessoa: iniciar não volta à consulta", () => {
    const { cb } = montar();
    h.cap.rail.onIniciarAtendimento(unico(emAnd("ru-outro")));
    expect(cb.onVoltarConsulta).not.toHaveBeenCalled();
  });

  it("nas ações do slot: some reagendar e cancelar", () => {
    montar({
      agenda: { viewMode: "semana", weekGridAppointments: [emAnd("ru-eu")] },
      props: { agendaIdAlvo: "a1" },
    });
    expect(h.cap.acoes.onReagendar).toBeNull();
    expect(h.cap.acoes.canCancelar).toBe(false);
    expect(h.cap.acoes.onCancelar ?? null).toBeNull();
  });
});

describe("AgendaDashboard rede: anamnese com slug da clínica", () => {
  const abrir = ({ patients, appt = apptA, slug = "clin-x" } = {}) => {
    montar({
      agenda: { viewMode: "semana", weekGridAppointments: [appt] },
      props: { agendaIdAlvo: String(appt.id), clinicaSlug: slug, patients },
    });
    return h.cap.acoes.onEnviarAnamnese;
  };
  const completo = [
    {
      id: "p1",
      nomeCompleto: "Ana Souza",
      nome: "Ana S",
      whatsapp: "11999990000",
      telefone: "1100",
      cpf: "123",
    },
  ];

  it("o slug vem da prop clinicaSlug; clinicaInfo.slug não vale", () => {
    montar({
      agenda: { viewMode: "semana", weekGridAppointments: [apptA] },
      props: {
        agendaIdAlvo: "a1",
        clinicaInfo: { slug: "clin-x" },
        patients: completo,
      },
    });
    act(() => h.cap.acoes.onEnviarAnamnese());
    expect(h.toast.error).toHaveBeenCalledTimes(1);
    expect(h.cap.escolha.open).toBe(false);
  });

  it("com slug: abre a escolha e monta a solicitação com os dados do paciente cadastrado", () => {
    const fn = abrir({ patients: completo });
    act(() => fn());
    expect(h.toast.error).not.toHaveBeenCalled();
    expect(h.cap.escolha.open).toBe(true);
    expect(h.cap.solicitar.payload).toEqual({
      pacienteId: "p1",
      telefonePaciente: "11999990000",
      pacienteNome: "Ana Souza",
      pacienteCpf: "123",
    });
  });

  it("QR gera a escolha local; cancelar volta à escolha; link por WhatsApp usa canal remoto", () => {
    const fn = abrir({ patients: completo });
    act(() => fn());
    act(() => h.cap.escolha.onSelectQrCode());
    expect(h.cap.escolha.open).toBe(false);
    expect(h.cap.solicitar.open).toBe(true);
    expect(h.cap.solicitar.escolha).toEqual({
      metodoCodigo: "DISPOSITIVO_PROPRIO_LOCAL",
      canalCodigo: null,
    });
    act(() => h.cap.solicitar.onCancelar());
    expect(h.cap.solicitar.open).toBe(false);
    expect(h.cap.escolha.open).toBe(true);
    act(() => h.cap.escolha.onSelectLink());
    expect(h.cap.solicitar.escolha).toEqual({
      metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
      canalCodigo: "WHATSAPP",
    });
    act(() => h.cap.solicitar.onConcluido());
    expect(h.cap.solicitar.payload ?? null).toBeNull();
  });

  it("sem whatsapp usa o telefone do cadastro; sem nome completo usa o nome", () => {
    let fn = abrir({
      patients: [{ id: "p1", nome: "Só Nome", telefone: "1100" }],
    });
    act(() => fn());
    expect(h.cap.solicitar.payload).toEqual({
      pacienteId: "p1",
      telefonePaciente: "1100",
      pacienteNome: "Só Nome",
      pacienteCpf: "",
    });
  });

  it('sem cadastro: usa os dados do agendamento; sem nada, nome "Paciente"', () => {
    const fn = abrir({
      patients: [],
      appt: { ...apptA, pacienteTelefone: "1177", pacienteCpf: "9" },
    });
    act(() => fn());
    expect(h.cap.solicitar.payload).toEqual({
      pacienteId: "p1",
      telefonePaciente: "1177",
      pacienteNome: "Ana Souza",
      pacienteCpf: "9",
    });
  });

  it("sem telefone o link avisa erro e mantém a escolha", () => {
    const fn = abrir({ patients: [{ id: "p1", nome: "Bia" }] });
    act(() => fn());
    act(() => h.cap.escolha.onSelectLink());
    expect(h.toast.error).toHaveBeenCalledWith(
      "Paciente sem telefone cadastrado.",
    );
    expect(h.cap.escolha.open).toBe(true);
    act(() => h.cap.escolha.onClose());
    expect(h.cap.escolha.open).toBe(false);
    expect(h.cap.solicitar.payload ?? null).toBeNull();
  });

  it("agendamento sem paciente identificável avisa erro e não abre", () => {
    const sem = { ...apptA, pacienteId: undefined, pacienteNome: undefined };
    const fn = abrir({ patients: [], appt: sem });
    act(() => fn());
    expect(h.toast.error).toHaveBeenCalledWith(
      "Não foi possível identificar o paciente deste agendamento.",
    );
    expect(h.cap.escolha.open).toBe(false);
  });
});

const hashTokens = (c) => {
  const t = c.split(/\s+/).filter(Boolean).sort().join(" ");
  let x = 5381;
  for (let i = 0; i < t.length; i++) x = ((x * 33) ^ t.charCodeAt(i)) >>> 0;
  return `${t.split(" ").length}:${x}`;
};

describe("AgendaDashboard rede: layout (impressão digital das classes) e props de nível 1", () => {
  it.each([
    ["semana", ["15:1256472843", "6:2178296920", "11:1813213077"]],
    ["grid", ["14:2425954073", "6:2178296920", "11:1813213077"]],
  ])(
    "modo %s: classes da seção, do contêiner e da lateral",
    (modo, esperado) => {
      const { container } = montar({ agenda: { viewMode: modo } });
      const sec = container.querySelector("section");
      const aside = container.querySelector('[data-rail="d"]').parentElement;
      expect(aside.tagName).toBe("ASIDE");
      expect(sec.parentElement.tagName).toBe("DIV");
      expect([
        hashTokens(sec.className),
        hashTokens(sec.parentElement.className),
        hashTokens(aside.className),
      ]).toEqual(esperado);
    },
  );

  it("o detalhe da semana recebe o nível 1 e as chaves esperadas", () => {
    montar({
      agenda: {
        isNivel1: true,
        viewMode: "semana",
        weekGridAppointments: [apptA],
      },
      props: { agendaIdAlvo: "a1" },
    });
    expect(h.cap.detalhe.isNivel1).toBe(true);
    expect(Object.keys(h.cap.detalhe).sort()).toEqual([
      "advanceOfferByAgendaId",
      "isNivel1",
      "onAdvanceClick",
      "onAgendarNesteHorario",
      "onClose",
      "onPrimary",
      "renderSlotActions",
      "target",
    ]);
  });

  it("o cartão do resumo recebe o nível 1", () => {
    montar({ agenda: { isNivel1: true, groupedAppointments: [dia] } });
    fireEvent.click(screen.getByText("2026-11-27"));
    expect(h.cap.cartao.isNivel1).toBe(true);
  });
});

describe("AgendaDashboard rede: anamnese pelo trilho", () => {
  const pats = [
    { id: "p1", nomeCompleto: "Ana Souza", whatsapp: "119", cpf: "1" },
  ];
  const dispara = (alvo, { slug = "s", patients = pats } = {}) => {
    montar({ props: { clinicaSlug: slug, patients } });
    act(() => h.cap.rail.onEnviarAnamnese(alvo));
  };

  it("usa o primeiro agendamento do alvo (único, grupo ou linha solta) e abre a escolha", () => {
    for (const alvo of [unico(apptA), grupo(apptA, apptB), apptA]) {
      h.cap = {};
      dispara(alvo);
      expect(h.cap.escolha.open).toBe(true);
      expect(h.cap.solicitar.payload).toEqual({
        pacienteId: "p1",
        telefonePaciente: "119",
        pacienteNome: "Ana Souza",
        pacienteCpf: "1",
      });
    }
    expect(h.toast.error).not.toHaveBeenCalled();
  });

  it("o primeiro do grupo manda: paciente do primeiro item", () => {
    dispara(grupo({ ...apptA, pacienteId: "p9" }, apptB), {
      patients: [{ id: "p9", nome: "Z" }],
    });
    expect(h.cap.solicitar.payload).toEqual({
      pacienteId: "p9",
      telefonePaciente: "",
      pacienteNome: "Z",
      pacienteCpf: "",
    });
  });

  it("alvo vazio ou nulo não faz nada; bloqueio segue o fluxo normal", () => {
    dispara(null);
    expect(h.cap.escolha.open).toBe(false);
    h.cap = {};
    dispara({ kind: "group", appointments: [] });
    expect(h.cap.escolha.open).toBe(false);
    expect(h.toast.error).not.toHaveBeenCalled();
    h.cap = {};
    dispara(unico({ ...apptA, tipo: "bloqueio" }));
    expect(h.cap.escolha.open).toBe(true);
  });

  it("sem slug avisa o erro do slug; sem paciente o erro do paciente vem antes do slug", () => {
    dispara(unico(apptA), { slug: "" });
    expect(h.toast.error).toHaveBeenCalledTimes(1);
    expect(h.toast.error.mock.calls[0][0].length).toBe(105);
    expect(h.cap.escolha.open).toBe(false);
    h.toast.error.mockClear();
    h.cap = {};
    dispara(unico({ ...apptA, pacienteId: undefined }), {
      slug: "",
      patients: [],
    });
    expect(h.toast.error).toHaveBeenCalledWith(
      "Não foi possível identificar o paciente deste agendamento.",
    );
    expect(h.toast.error).toHaveBeenCalledTimes(1);
  });
});
