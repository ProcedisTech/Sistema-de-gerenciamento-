import { createElement, StrictMode } from "react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaFormModal } from "./AgendaFormModal.jsx";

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
vi.mock("../../hooks/useMediaQuery.js", () => ({ useMediaQuery: () => true }));
vi.mock("../../hooks/agenda/useDisponibilidadeDoDia.js", () => ({
  useDisponibilidadeDoDia: () => ({
    slots: [
      {
        hora: "09:00:00",
        profissionais: [
          { roleUserId: "ana", nome: "Dra. Ana" },
          { roleUserId: "bob", nome: "Dr. Bob" },
        ],
      },
    ],
    loading: false,
    error: null,
    reload: () => {},
  }),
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

const equipe = [
  { roleUserId: "ana", nome: "Dra. Ana", apareceNaAgenda: true },
  { roleUserId: "oculto", nome: "Dr. Oculto", apareceNaAgenda: false },
];

function agenda(extra) {
  return {
    modalMode: "create",
    isModoPlanejamento: false,
    patientSelectLocked: false,
    roleUserIdAgenda: "",
    equipeList: equipe,
    procedimentoOptions: [],
    itensPlanoDisponiveis: [],
    planoItemEscolhidoPorCatalogo: {},
    setPlanoItemEscolhidoPorCatalogo: vi.fn(),
    form: {
      pacienteId: "",
      pacienteNome: "",
      tipoAtendimento: "procedimento",
      tipoAtendimentoLocked: false,
      catalogoProcedimentoSaudeIds: [],
      data: "2026-11-26",
      horaInicio: "",
      horaFimSlot: "",
      observacao: "",
    },
    updateForm: vi.fn(),
    saveAppointment: vi.fn(),
    closeModal: vi.fn(),
    selectDispCalendarioDia: vi.fn(),
    selectDispSlot: vi.fn(),
    clearRangeSelection: vi.fn(),
    handleProximoHorarioLivre: vi.fn(),
    dispCalendarioHeatmap: { cells: [] },
    canSeeAgendaMulti: true,
    canEncaixarForaDisp: true,
    setRoleUserIdAgenda: vi.fn(),
    ...extra,
  };
}

function Embrulho({ children }) {
  return createElement(StrictMode, null, children);
}

describe("AgendaFormModal", () => {
  it("lista só quem aparece na agenda", () => {
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaFormModal, { agenda: agenda() }),
      ),
    );
    fireEvent.focus(
      screen.getByRole("combobox", { name: "Buscar profissional" }),
    );
    expect(
      screen.getByRole("option", { name: /Dra\. Ana/ }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("option", { name: /Dr\. Oculto/ }),
    ).not.toBeInTheDocument();
  });

  it("trava o profissional no reagendar", () => {
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaFormModal, {
          agenda: agenda({ modalMode: "reagendar", roleUserIdAgenda: "ana" }),
        }),
      ),
    );
    expect(
      screen.queryByRole("combobox", { name: "Buscar profissional" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Dra. Ana")).toBeInTheDocument();
  });

  it("repassa o dia selecionado do formulário", () => {
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaFormModal, {
          agenda: agenda({
            dispCalendarioHeatmap: {
              monthLabel: "novembro",
              cells: [
                {
                  iso: "2026-11-26",
                  inCurrentMonth: true,
                  clickable: true,
                  isPast: false,
                  fechado: false,
                },
              ],
            },
          }),
        }),
      ),
    );
    expect(
      screen.getByRole("gridcell", { selected: true }),
    ).toBeInTheDocument();
  });

  const diaComSlot = {
    slots: [{ hhmm: "09:00", state: "livre", clickable: true, startMin: 540 }],
    windows: [],
    dayEndMin: 20 * 60,
    isFallback: false,
  };

  function clicarNove() {
    fireEvent.click(screen.getByRole("option", { name: /09:00/ }));
  }

  it("profissional do topo entra no horário sem o botão Selecionar", () => {
    const handleRangeSlotClick = vi.fn();
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaFormModal, {
          agenda: agenda({
            roleUserIdAgenda: "ana",
            handleRangeSlotClick,
            dispDaySlots: diaComSlot,
          }),
        }),
      ),
    );
    expect(
      screen.getByRole("button", { name: "Profissional selecionado: Dra. Ana. Trocar." }),
    ).toBeInTheDocument();
    clicarNove();
    expect(handleRangeSlotClick).toHaveBeenCalledWith({
      hora: "09:00",
      profissional: expect.objectContaining({ roleUserId: "ana" }),
    });
    expect(screen.queryByRole("button", { name: "Selecionar" })).not.toBeInTheDocument();
  });

  it("sem profissional no topo o clique abre a lista e não marca o horário", () => {
    const handleRangeSlotClick = vi.fn();
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaFormModal, {
          agenda: agenda({
            roleUserIdAgenda: "",
            handleRangeSlotClick,
            dispDaySlots: diaComSlot,
          }),
        }),
      ),
    );
    clicarNove();
    expect(handleRangeSlotClick).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button", { name: "Selecionar" }).length).toBeGreaterThan(0);
  });

  it("clique direto no horário também vale quando a visão multi não vem no objeto", () => {
    const handleRangeSlotClick = vi.fn();
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaFormModal, {
          agenda: agenda({
            canSeeAgendaMulti: undefined,
            roleUserIdAgenda: "ana",
            handleRangeSlotClick,
            dispDaySlots: diaComSlot,
          }),
        }),
      ),
    );
    clicarNove();
    expect(handleRangeSlotClick).toHaveBeenCalledWith({
      hora: "09:00",
      profissional: expect.objectContaining({ roleUserId: "ana" }),
    });
    expect(screen.queryByRole("button", { name: "Selecionar" })).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Profissional selecionado: Dra. Ana. Trocar." }),
    ).toBeInTheDocument();
  });
});
