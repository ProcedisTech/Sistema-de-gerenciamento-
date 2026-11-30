import { createElement } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaFormModal } from "./AgendaFormModal.jsx";

const midia = vi.hoisted(() => ({ desktop: true }));

vi.mock("../../contexts/OrgContext", () => ({
  useOrg: () => ({
    roleUserId: "prof-1",
    roleNome: "Dra. Teste",
    orgId: "org-1",
    apareceNaAgenda: true,
  }),
}));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn() }),
}));
vi.mock("../../hooks/useMediaQuery.js", () => ({
  useMediaQuery: () => midia.desktop,
}));

beforeAll(() => {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  });
});

const celula = {
  iso: "2026-11-26",
  inCurrentMonth: true,
  clickable: true,
  isPast: false,
  fechado: false,
};

function agenda(form = {}, extra = {}) {
  return {
    modalMode: "create",
    isModoPlanejamento: false,
    patientSelectLocked: false,
    roleUserIdAgenda: "ana",
    equipeList: [
      { roleUserId: "ana", nome: "Dra. Ana", apareceNaAgenda: true },
    ],
    procedimentoOptions: [],
    itensPlanoDisponiveis: [],
    planoItemEscolhidoPorCatalogo: {},
    setPlanoItemEscolhidoPorCatalogo: vi.fn(),
    form: {
      pacienteId: "p1",
      pacienteNome: "Paciente",
      tipoAtendimento: "procedimento",
      tipoAtendimentoLocked: false,
      catalogoProcedimentoSaudeIds: [],
      data: "2026-11-26",
      horaInicio: "",
      horaFimSlot: "",
      observacao: "",
      ...form,
    },
    updateForm: vi.fn(),
    saveAppointment: vi.fn(),
    closeModal: vi.fn(),
    clearRangeSelection: vi.fn(),
    dispCalendarioHeatmap: { monthLabel: "novembro", cells: [celula] },
    canSeeAgendaMulti: true,
    canEncaixarForaDisp: true,
    setRoleUserIdAgenda: vi.fn(),
    ...extra,
  };
}

function abrir(a) {
  return render(createElement(AgendaFormModal, { agenda: a }));
}

const retorno = {
  tipoAtendimento: "retorno",
  procedimentoFeitoOrigemId: "7",
  procedimentosFeitosRaiz: [
    { id: 7, catalogoProcedimentoNome: "Limpeza", nome: "Outro" },
  ],
};

describe("AgendaFormModal lote 54 (rede)", () => {
  it("mobile: a folha de data repassa o dia selecionado", () => {
    midia.desktop = false;
    abrir(agenda());
    expect(screen.queryByRole("gridcell")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Escolher data e horário"));
    expect(
      screen.getByRole("gridcell", { selected: true }),
    ).toBeInTheDocument();
  });

  it("retorno com vinculo ao plano: mostra o cartao travado pelo nome da raiz", () => {
    midia.desktop = true;
    abrir(agenda(retorno, { retornoTemVinculoPlano: true }));
    expect(screen.getByText("Retorno de: Limpeza")).toBeInTheDocument();
    expect(screen.queryByText("Trocar")).not.toBeInTheDocument();
  });

  it("retorno so com a origem do historico: cartao com Trocar e selo de historico", () => {
    midia.desktop = true;
    abrir(agenda(retorno));
    expect(screen.getByText("Retorno de: Outro")).toBeInTheDocument();
    expect(screen.getByText("Histórico / Prontuário")).toBeInTheDocument();
    expect(screen.getByText("Trocar")).toBeInTheDocument();
  });

  it("Trocar limpa a origem e abre o seletor", () => {
    midia.desktop = true;
    const a = agenda(retorno);
    abrir(a);
    fireEvent.click(screen.getByLabelText("Trocar procedimento de origem"));
    expect(a.updateForm).toHaveBeenCalledWith("procedimentoFeitoOrigemId", "");
    expect(screen.queryByText("Retorno de: Outro")).not.toBeInTheDocument();
  });

  it("retorno sem origem: sem cartao de origem", () => {
    midia.desktop = true;
    abrir(
      agenda({
        tipoAtendimento: "retorno",
        procedimentosFeitosRaiz: retorno.procedimentosFeitosRaiz,
      }),
    );
    expect(screen.queryByText(/Retorno de:/)).not.toBeInTheDocument();
  });
  it("origem vem so de procedimentoFeitoOrigemId (numero e espaco aceitos)", () => {
    midia.desktop = true;
    const base = {
      tipoAtendimento: "retorno",
      procedimentosFeitosRaiz: [
        { id: 7, nome: "H7" },
        { id: 8, nome: "H8" },
      ],
    };
    const { unmount } = abrir(
      agenda({ ...base, procedimentoFeitoOrigemId: 7 }),
    );
    expect(screen.getByText("Retorno de: H7")).toBeInTheDocument();
    unmount();
    const outro = abrir(agenda({ ...base, procedimentoFeitoOrigemId: " 8 " }));
    expect(screen.getByText("Retorno de: H8")).toBeInTheDocument();
    outro.unmount();
    abrir(agenda({ ...base, retornoOrigemId: "8", origemId: "8" }));
    expect(screen.queryByText(/Retorno de:/)).not.toBeInTheDocument();
  });
});
