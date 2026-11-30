// Rede de caixa-preta do PatientPreviewPanel (prévia do paciente). Lote 10 da repescagem.
// A lista (PatientsListView) fica em PatientsListView.lista.rede.test.jsx (um describe por arquivo, por causa do erro 'config' do Vitest).
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PatientPreviewPanel } from "./PatientsListView.jsx";

const papel = vi.hoisted(() => ({
  isNivel1: false,
  canSeeProntuario: false,
  canStartAnamnese: false,
  canDeleteAgenda: false,
  roleUserId: "ru-1",
}));
const h = vi.hoisted(() => ({ rail: null, cards: [], getRail: [] }));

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
vi.mock("../../services/api", () => ({
  anamneseApi: {},
  procedimentosApi: { byPaciente: () => Promise.resolve([]) },
}));
vi.mock("../agenda/AgendaRailCardActions.jsx", () => ({
  AgendaRailCardActions: function Rail(props) {
    h.rail = props;
    return <div data-testid="rail" />;
  },
  ConsultaEmAndamentoChip: () => null,
  ProfissionalSubstituidoBadge: () => null,
}));
vi.mock("./ProcedureTimelineBlock.jsx", async (orig) => {
  const real = await orig();
  return {
    ...real,
    ProcedureTimelinePreviewCard: (p) => {
      h.cards.push(p);
      return (
        <div data-testid={`card-${p.depth}`}>
          <button
            type="button"
            onClick={p.onPress}
          >{`abrir ${p.procedureName}`}</button>
          {p.onToggleRetornos ? (
            <button
              type="button"
              onClick={p.onToggleRetornos}
            >{`retornos ${p.procedureName}`}</button>
          ) : null}
        </div>
      );
    },
  };
});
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

const PACIENTE = {
  id: "p1",
  nome: "Maria",
  cpf: "111",
  telefone: "61999990000",
};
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
  profissionalRoleUserId: "ru-9",
  roleUserId: "ru-8",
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

let f;
function desenhar(extra) {
  f = {
    irPara: vi.fn(),
    closeDetail: vi.fn(),
    onStartAttendance: vi.fn(),
    onVoltarConsulta: vi.fn(),
    onSolicitarAnamnese: vi.fn(),
    onSlotCancelar: vi.fn(),
    captureProfileNavSnapshot: vi.fn(),
    agendaSchedule: {
      handleAtualizarStatus: vi.fn(),
      handleEnviarWhatsApp: vi.fn(),
      openReagendarModal: vi.fn(),
    },
  };
  return render(
    <PatientPreviewPanel
      selectedPatient={PACIENTE}
      detailTitleId="t"
      getPatientInitials={() => "M"}
      {...f}
      entradasHoje={[{ kind: "single", appointment: SLOT }]}
      {...extra}
    />,
  );
}
const proc = (i, extra = {}) => ({
  id: `r${i}`,
  procedimentoNome: `Proc${i}`,
  profissionalNome: `Prof${i}`,
  criadoEm: `2026-10-0${i + 1}T12:00:00Z`,
  ...extra,
});

beforeEach(() => {
  Object.assign(papel, {
    isNivel1: false,
    canSeeProntuario: false,
    canStartAnamnese: false,
    canDeleteAgenda: false,
    roleUserId: "ru-1",
  });
  h.rail = null;
  h.cards.length = 0;
  h.getRail.length = 0;
});

describe("prévia sem prontuário", () => {
  it("mostra a visualização limitada e não a linha do tempo", () => {
    papel.canSeeProntuario = false;
    desenhar({
      previewProcedures: [
        { id: "proc-1", procedimentoNome: "Limpeza", profissionalNome: "Ana" },
      ],
    });
    expect(screen.getByText("Visualização Limitada")).toBeTruthy();
    expect(
      screen.getByText(
        "Você não possui permissão para ver os procedimentos deste paciente.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("abrir Limpeza")).toBeNull();
    expect(h.cards).toHaveLength(0);
  });

  it("sem prontuário e sem procedimentos o aviso é o mesmo", () => {
    desenhar({});
    expect(screen.getByText("Visualização Limitada")).toBeTruthy();
    expect(screen.queryByText("Nenhum procedimento registrado")).toBeNull();
  });

  it("com prontuário e sem procedimentos diz que não há registro", () => {
    papel.canSeeProntuario = true;
    desenhar({});
    expect(screen.queryByText("Visualização Limitada")).toBeNull();
    expect(screen.getByText("Nenhum procedimento registrado")).toBeTruthy();
  });

  it("carregando mostra o texto de carregamento no lugar da linha do tempo e do vazio", () => {
    papel.canSeeProntuario = true;
    desenhar({ loadingPreviewProcedures: true, previewProcedures: [proc(0)] });
    expect(screen.getByText("Carregando procedimentos…")).toBeTruthy();
    expect(screen.queryByText("Nenhum procedimento registrado")).toBeNull();
    expect(h.cards).toHaveLength(0);
  });
});

describe("prévia: cabeçalho e botões", () => {
  it("mostra nome, telefone e o link do WhatsApp com o 55 na frente", () => {
    desenhar({});
    expect(screen.getByRole("heading", { name: "Maria" }).id).toBe("t");
    expect(screen.getByText("61999990000")).toBeTruthy();
    expect(
      screen.getByTitle("Abrir conversa no WhatsApp").getAttribute("href"),
    ).toBe("https://wa.me/5561999990000");
  });

  it("Fechar painel chama closeDetail", () => {
    desenhar({});
    fireEvent.click(screen.getByLabelText("Fechar painel"));
    expect(f.closeDetail).toHaveBeenCalledTimes(1);
  });

  it('Ver Perfil guarda o snapshot pelo CPF e vai para o perfil; nível 1 vê "Ver Cadastro"', () => {
    desenhar({});
    fireEvent.click(screen.getByTitle("Ver Perfil"));
    expect(f.captureProfileNavSnapshot).toHaveBeenCalledWith("111");
    expect(f.irPara).toHaveBeenCalledWith("/pacientes/p1");
  });

  it('nível 1: título "Ver Cadastro" e sem o bloco Agendamento de Hoje nem o trilho', () => {
    Object.assign(papel, {
      isNivel1: true,
      canStartAnamnese: true,
      canSeeProntuario: true,
    });
    desenhar({ previewAgendaSlot: SLOT });
    expect(screen.getByTitle("Ver Cadastro")).toBeTruthy();
    expect(screen.queryByTitle("Ver Perfil")).toBeNull();
    expect(screen.queryByText("Agendamento de Hoje")).toBeNull();
    expect(h.rail).toBeNull();
    expect(h.getRail).toHaveLength(0);
  });
});

describe("prévia: Iniciar Atendimento (handleIniciarAtendimentoClick)", () => {
  it("sem permissão de iniciar anamnese não existe o botão", () => {
    papel.canStartAnamnese = false;
    desenhar({ previewAgendaSlot: SLOT });
    expect(screen.queryByTitle("Iniciar Atendimento")).toBeNull();
  });

  it("com slot manda o paciente e as opções exatas do slot, com lote só do card", () => {
    papel.canStartAnamnese = true;
    desenhar({ previewAgendaSlot: SLOT });
    fireEvent.click(screen.getByTitle("Iniciar Atendimento"));
    expect(f.onStartAttendance).toHaveBeenCalledTimes(1);
    expect(f.onStartAttendance.mock.calls[0][0]).toBe(PACIENTE);
    expect(f.onStartAttendance.mock.calls[0][1]).toEqual(OPCOES_SLOT);
  });

  it("sem slot manda opções vazias", () => {
    papel.canStartAnamnese = true;
    desenhar({});
    fireEvent.click(screen.getByTitle("Iniciar Atendimento"));
    expect(f.onStartAttendance).toHaveBeenCalledWith(PACIENTE, {});
  });

  it("sem onStartAttendance o botão fica desabilitado e o clique não faz nada", () => {
    papel.canStartAnamnese = true;
    desenhar({ onStartAttendance: undefined });
    const b = screen.getByTitle("Iniciar Atendimento");
    expect(b.disabled).toBe(true);
    fireEvent.click(b);
    expect(f.irPara).not.toHaveBeenCalled();
  });

  it("com a anamnese carregando o botão fica desabilitado", () => {
    papel.canStartAnamnese = true;
    desenhar({ previewAnamneseLoading: true });
    expect(screen.getByTitle("Iniciar Atendimento").disabled).toBe(true);
  });
});

describe("prévia: bloco Agendamento de Hoje (trilho)", () => {
  it("com slot e sem nível 1 monta o trilho com as ações exatas", () => {
    Object.assign(papel, { canStartAnamnese: true, canDeleteAgenda: true });
    desenhar({ previewAgendaSlot: SLOT });
    expect(screen.getByText("Agendamento de Hoje")).toBeTruthy();
    expect(h.rail.appointment).toBe(SLOT);
    expect(h.rail.className).toBe("w-full");
    expect(h.rail.compact).toBe(false);
    expect(h.rail.actions).toEqual({
      primary: "iniciar",
      secondary: ["anamnese", "whatsapp", "reagendar", "cancelar"],
      emAndamento: false,
    });
    expect(h.getRail).toEqual([
      [
        "confirmado",
        true,
        true,
        { emAndamento: false, minha: false, atendimentoId: null },
        { isTitular: false },
      ],
    ]);
    expect(h.rail.onVoltarConsulta).toBe(f.onVoltarConsulta);
  });

  it("sem slot não há bloco nem trilho", () => {
    papel.canStartAnamnese = true;
    desenhar({});
    expect(screen.queryByText("Agendamento de Hoje")).toBeNull();
    expect(h.rail).toBeNull();
  });

  it("sem permissão de apagar agenda o trilho não oferece cancelar", () => {
    Object.assign(papel, { canStartAnamnese: true, canDeleteAgenda: false });
    desenhar({ previewAgendaSlot: SLOT });
    expect(h.rail.actions.secondary).toEqual([
      "anamnese",
      "whatsapp",
      "reagendar",
    ]);
    expect(h.getRail[0].slice(0, 3)).toEqual(["confirmado", true, false]);
  });

  it("sem onSlotCancelar o trilho também não oferece cancelar", () => {
    Object.assign(papel, { canStartAnamnese: true, canDeleteAgenda: true });
    desenhar({ previewAgendaSlot: SLOT, onSlotCancelar: undefined });
    expect(h.rail.actions.secondary).not.toContain("cancelar");
    expect(h.getRail[0].slice(0, 3)).toEqual(["confirmado", true, false]);
  });

  it("sem permissão de iniciar anamnese o trilho sai sem ação principal", () => {
    Object.assign(papel, { canStartAnamnese: false, canDeleteAgenda: true });
    desenhar({ previewAgendaSlot: SLOT });
    expect(h.rail.actions).toEqual({
      primary: null,
      secondary: ["anamnese", "whatsapp", "reagendar", "cancelar"],
      emAndamento: false,
    });
    expect(h.getRail[0].slice(0, 3)).toEqual(["confirmado", false, true]);
  });

  it("os botões do trilho chamam as funções certas com o slot", () => {
    Object.assign(papel, { canStartAnamnese: true, canDeleteAgenda: true });
    desenhar({ previewAgendaSlot: SLOT });
    const { handleAtualizarStatus, handleEnviarWhatsApp, openReagendarModal } =
      f.agendaSchedule;
    h.rail.onConfirmar();
    expect(handleAtualizarStatus).toHaveBeenCalledWith("ag-1", "confirmado");
    h.rail.onWhatsApp();
    expect(handleEnviarWhatsApp).toHaveBeenCalledWith("ag-1");
    h.rail.onReagendar();
    expect(openReagendarModal.mock.calls[0][0]).toBe(SLOT);
    expect(openReagendarModal.mock.calls[0][1]).toEqual([SLOT]);
    h.rail.onCancelar();
    expect(f.onSlotCancelar).toHaveBeenCalledWith(SLOT);
    h.rail.onEnviarAnamnese();
    expect(f.onSolicitarAnamnese).toHaveBeenCalledWith(SLOT);
    h.rail.onIniciarAtendimento();
    expect(f.onStartAttendance.mock.calls[0][0]).toBe(PACIENTE);
    expect(f.onStartAttendance.mock.calls[0][1]).toEqual(OPCOES_SLOT);
  });

  it("o lote leva só as linhas do card do slot, não o dia todo", () => {
    papel.canStartAnamnese = true;
    const outro = {
      ...SLOT,
      agendaId: "ag-2",
      id: "id-2",
      procedimentoNome: "OUTRO",
    };
    desenhar({
      previewAgendaSlot: SLOT,
      entradasHoje: [
        { kind: "single", appointment: SLOT },
        { kind: "single", appointment: outro },
      ],
    });
    fireEvent.click(screen.getByTitle("Iniciar Atendimento"));
    const lote = f.onStartAttendance.mock.calls[0][1].lote;
    expect(lote.map((l) => l.procedimentoNome)).toEqual(["PN"]);
  });
});

describe("prévia: linha do tempo (goToPacienteProntuario)", () => {
  beforeEach(() => {
    papel.canSeeProntuario = true;
  });

  it('mostra no máximo 3 procedimentos e o "Ver mais" com o total', () => {
    desenhar({ previewProcedures: [proc(0), proc(1), proc(2), proc(3)] });
    expect(h.cards.map((c) => c.procedureName)).toEqual([
      "Proc3",
      "Proc2",
      "Proc1",
    ]);
    expect(screen.getByText(/Ver mais no prontuário/).textContent).toBe(
      "Ver mais no prontuário (4 procedimentos)",
    );
  });

  it('com 1 procedimento não há "Ver mais"', () => {
    desenhar({ previewProcedures: [proc(0)] });
    expect(screen.queryByText(/Ver mais no prontuário/)).toBeNull();
  });

  it("props exatas do cartão da linha do tempo", () => {
    desenhar({
      previewProcedures: [
        proc(0, {
          profissionalAgendadoNome: "Agendada",
          motivoTrocaProfissional: "Atestado",
          statusNome: "Concluído",
          isRetoque: true,
          fotos: [1, 2],
          observacao: " obs ",
          temTermo: true,
        }),
      ],
    });
    const { onPress, ...resto } = h.cards[0];
    expect(typeof onPress).toBe("function");
    expect(resto).toEqual({
      dateLabel: "01/10/2026",
      timeLabel: "09:00",
      procedureName: "Proc0",
      professionalName: "Prof0",
      profissionalAgendadoNome: "Agendada",
      motivoTrocaProfissional: "Atestado",
      depth: 0,
      retornoCount: 0,
      isRetoque: true,
      statusNome: "Concluído",
      fotosCount: 2,
      hasTermo: true,
      hasObservacao: true,
      isRetornosExpanded: false,
      onToggleRetornos: undefined,
    });
  });

  it("só os campos profissionalAgendadoNome e motivoTrocaProfissional chegam ao cartão (os alternativos viram null)", () => {
    desenhar({
      previewProcedures: [
        proc(0, {
          agendadoProfissionalNome: "APN",
          profissionalOriginalNome: "PON",
          motivoTroca: "MT",
        }),
      ],
    });
    expect(h.cards[0].profissionalAgendadoNome).toBeNull();
    expect(h.cards[0].motivoTrocaProfissional).toBeNull();
  });

  it('nomes de reserva: procedimento sem nome vira "Procedimento", sem profissional vira "—"', () => {
    desenhar({
      previewProcedures: [{ id: "x", criadoEm: "2026-10-01T12:00:00Z" }],
    });
    expect(h.cards[0].procedureName).toBe("Procedimento");
    expect(h.cards[0].professionalName).toBe("—");
  });

  it('sem criadoEm usa data e hora do próprio procedimento; sem nada vira "-"', () => {
    desenhar({
      previewProcedures: [
        { id: "a", nome: "Antigo", data: " 05/09 ", hora: "10:30 " },
        { id: "b", procedimentoNome: "Vazio" },
      ],
    });
    const a = h.cards.find((c) => c.procedureName === "Antigo");
    const b = h.cards.find((c) => c.procedureName === "Vazio");
    expect([a.dateLabel, a.timeLabel]).toEqual(["05/09", "10:30"]);
    expect([b.dateLabel, b.timeLabel]).toEqual(["-", ""]);
  });

  it("sem procedimentos da API usa o que veio no próprio paciente", () => {
    render(
      <PatientPreviewPanel
        selectedPatient={{
          ...PACIENTE,
          procedures: [proc(0, { procedimentoNome: "Do paciente" })],
        }}
        detailTitleId="t"
        closeDetail={() => {}}
        getPatientInitials={() => "M"}
        irPara={() => {}}
      />,
    );
    expect(h.cards.map((c) => c.procedureName)).toEqual(["Do paciente"]);
  });

  it('clicar no cartão ou em "Ver mais" guarda o snapshot e abre o prontuário', () => {
    desenhar({ previewProcedures: [proc(0), proc(1), proc(2), proc(3)] });
    fireEvent.click(screen.getByText("abrir Proc3"));
    expect(f.captureProfileNavSnapshot).toHaveBeenCalledWith("111");
    expect(f.irPara).toHaveBeenLastCalledWith("/pacientes/p1/prontuario");
    f.irPara.mockClear();
    fireEvent.click(screen.getByText(/Ver mais no prontuário/));
    expect(f.irPara).toHaveBeenCalledWith("/pacientes/p1/prontuario");
  });

  it("captureProfileNavSnapshot é opcional: sem ele o clique ainda navega", () => {
    desenhar({
      previewProcedures: [proc(0)],
      captureProfileNavSnapshot: undefined,
    });
    fireEvent.click(screen.getByText("abrir Proc0"));
    expect(f.irPara).toHaveBeenCalledWith("/pacientes/p1/prontuario");
  });

  it("retornos: aparecem por vínculo de origem, abrem e fecham no clique, com cartão de profundidade 1", () => {
    desenhar({
      previewProcedures: [
        proc(0, { profissionalAgendadoNome: "x" }),
        {
          id: "c1",
          procedimentoNome: "Ret1",
          profissionalNome: "PR",
          procedimentoFeitoOrigemId: "r0",
          criadoEm: "2026-10-05T12:00:00Z",
          fotos: [1],
          isRetoque: true,
        },
      ],
    });
    const raiz = h.cards.find((c) => c.procedureName === "Proc0");
    expect(raiz.retornoCount).toBe(1);
    expect(raiz.isRetornosExpanded).toBe(false);
    expect(screen.queryByTestId("card-1")).toBeNull();
    fireEvent.click(screen.getByText("retornos Proc0"));
    expect(screen.getByTestId("card-1")).toBeTruthy();
    const filho = h.cards.filter((c) => c.depth === 1).at(-1);
    const { onPress, ...resto } = filho;
    expect(typeof onPress).toBe("function");
    expect(resto).toEqual({
      dateLabel: "05/10/2026",
      timeLabel: "09:00",
      procedureName: "Ret1",
      professionalName: "PR",
      depth: 1,
      retornoCount: 0,
      isRetoque: true,
      statusNome: "",
      fotosCount: 1,
      hasTermo: false,
      hasObservacao: false,
      profissionalAgendadoNome: null,
      motivoTrocaProfissional: null,
    });
    expect(
      h.cards.filter((c) => c.procedureName === "Proc0").at(-1)
        .isRetornosExpanded,
    ).toBe(true);
    fireEvent.click(screen.getByText("abrir Ret1"));
    expect(f.irPara).toHaveBeenLastCalledWith("/pacientes/p1/prontuario");
    fireEvent.click(screen.getByText("retornos Proc0"));
    expect(screen.queryByTestId("card-1")).toBeNull();
  });
});
