import { createElement, StrictMode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

vi.mock("./AgendaTopbar.jsx", () => ({ AgendaTopbar: () => null }));
vi.mock("./AgendaControlStrip.jsx", () => ({ AgendaControlStrip: () => null }));
vi.mock("./AgendaCalendarGrid.jsx", () => ({ AgendaCalendarGrid: () => null }));
vi.mock("./AgendaCalendarSkeleton.jsx", () => ({
  AgendaCalendarSkeleton: () => null,
}));
vi.mock("./AgendaDaySheet.jsx", () => ({ AgendaDaySheet: () => null }));
vi.mock("./AgendaWeekStrip.jsx", () => ({ AgendaWeekStrip: () => null }));
vi.mock("./AgendaKbdHint.jsx", () => ({ AgendaKbdHint: () => null }));
vi.mock("./WeekTimeGrid", () => ({ WeekTimeGrid: () => null }));
vi.mock("./AgendaWeekSlotDetailModal.jsx", () => ({
  AgendaWeekSlotDetailModal: () => null,
}));
vi.mock("./AgendaSummaryEntryCard.jsx", () => ({
  AgendaSummaryEntryCard: () => null,
}));
vi.mock("./AgendaAdvanceConfirmModal.jsx", () => ({
  AgendaAdvanceConfirmModal: () => null,
}));
vi.mock("./AgendaNovoChoiceModal.jsx", () => ({
  AgendaNovoChoiceModal: () => null,
}));
vi.mock("../assinaturas/ModalEscolhaAssinatura.jsx", () => ({
  ModalEscolhaAssinatura: () => null,
}));
vi.mock("../anamnese/SolicitarAnamneseModal.jsx", () => ({
  SolicitarAnamneseModal: () => null,
}));
vi.mock("./useAgendaPage", () => ({ formatLongDate: (iso) => String(iso) }));
vi.mock("./hooks/useAgendaKeyboardShortcuts.js", () => ({
  useAgendaKeyboardShortcuts: () => {},
}));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));
vi.mock("../../hooks/useMediaQuery.js", () => ({ useMediaQuery: () => true }));
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), info: vi.fn() }),
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({
    canDeleteAgenda: true,
    canStartAnamnese: true,
    roleUserId: "ru-eu",
  }),
}));
vi.mock("./AgendaDayRail.jsx", () => ({
  AgendaDayRail: (props) =>
    createElement(
      "div",
      null,
      props.showProfissional ? "mostra-profissional" : "esconde-profissional",
      props.onAdvanceClick ? " avanco-ligado" : " avanco-desligado",
    ),
}));

const { AgendaDashboard } = await import("./AgendaDashboard.jsx");

function Embrulho({ children }) {
  return createElement(StrictMode, null, children);
}

function agendaBase(extra) {
  return {
    viewMode: "list",
    loading: false,
    isNivel1: false,
    error: null,
    groupedAppointments: [],
    appointments: [],
    selectedDayAppointments: [],
    filteredWeekGridAppointments: [],
    todayIso: "2026-11-26",
    selectedDay: "2026-11-26",
    weekDayIsos: [],
    appointmentsByDate: {},
    statusFilters: [],
    statusFilterCounts: {},
    closeDaySheet: () => {},
    selectDay: () => {},
    handleAtualizarStatus: vi.fn(),
    handleEnviarWhatsApp: vi.fn(),
    refreshDashboard: vi.fn(),
    canSeeAgendaMulti: true,
    equipeList: [
      { roleUserId: "a", nome: "Dra. Ana", apareceNaAgenda: true },
      { roleUserId: "b", nome: "Dr. Bruno", apareceNaAgenda: true },
    ],
    ...extra,
  };
}

function montar(extra) {
  render(
    createElement(
      Embrulho,
      null,
      createElement(AgendaDashboard, {
        agenda: agendaBase(extra),
        patients: [],
        onStartAttendance: vi.fn(),
        onVoltarConsulta: vi.fn(),
        onSlotCancelar: vi.fn(),
        onSlotReagendar: vi.fn(),
      }),
    ),
  );
}

describe("AgendaDashboard", () => {
  beforeEach(() => {
    vi.spyOn(window, "alert").mockImplementation(() => {});
  });

  it("mostra o profissional quando a agenda vê várias pessoas e há mais de um visível", () => {
    montar();
    expect(screen.getAllByText(/mostra-profissional/).length).toBeGreaterThan(
      0,
    );
  });

  it("esconde o profissional quando só um aparece na agenda", () => {
    montar({
      equipeList: [
        { roleUserId: "a", nome: "Dra. Ana", apareceNaAgenda: true },
        { roleUserId: "c", nome: "Dra. Clara", apareceNaAgenda: false },
      ],
    });
    expect(screen.getAllByText(/esconde-profissional/).length).toBeGreaterThan(
      0,
    );
  });

  it("nível 1 desliga o avanço no trilho", () => {
    montar({ isNivel1: true });
    expect(screen.getAllByText(/avanco-desligado/).length).toBeGreaterThan(0);
  });
});
