import { createElement, StrictMode } from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

vi.mock("./CalendarioMensal.jsx", () => ({ CalendarioMensal: () => null }));
vi.mock("./DuracaoPills.jsx", () => ({ DuracaoPills: () => null }));

const { AgendaBloqueioModal } = await import("./AgendaBloqueioModal.jsx");

const equipe = [
  { roleUserId: "ana", nome: "Dra. Ana", apareceNaAgenda: true },
  { roleUserId: "oculto", nome: "Dr. Oculto", apareceNaAgenda: false },
];

function agenda(extra) {
  return {
    bloqueioModalOpen: true,
    bloqueioForm: {
      data: "2026-11-26",
      horaInicio: "09:00",
      horaFim: "10:00",
      diaInteiro: false,
    },
    closeBloqueioModal: vi.fn(),
    setRoleUserIdAgenda: vi.fn(),
    updateBloqueioForm: vi.fn(),
    roleUserIdAgenda: "",
    equipeList: equipe,
    canSeeAgendaMulti: true,
    ...extra,
  };
}

function Embrulho({ children }) {
  return createElement(StrictMode, null, children);
}

describe("AgendaBloqueioModal", () => {
  it("lista só quem aparece na agenda", () => {
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaBloqueioModal, { agenda: agenda() }),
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

  it("trava o profissional quando não pode ver várias agendas", () => {
    render(
      createElement(
        Embrulho,
        null,
        createElement(AgendaBloqueioModal, {
          agenda: agenda({ canSeeAgendaMulti: false, roleUserIdAgenda: "ana" }),
        }),
      ),
    );
    expect(
      screen.queryByRole("combobox", { name: "Buscar profissional" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Dra. Ana")).toBeInTheDocument();
  });
});
