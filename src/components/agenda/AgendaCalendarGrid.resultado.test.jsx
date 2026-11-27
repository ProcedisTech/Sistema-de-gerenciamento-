import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AgendaCalendarGrid } from "./AgendaCalendarGrid.jsx";
import { AgendaTopbar } from "./AgendaTopbar.jsx";

vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({ hhmm: "09:00", minutos: 540 }),
}));

function temTokens(classe, partes) {
  const pedacos = String(classe || "").split(" ");
  partes.forEach(function parte(token) {
    expect(pedacos.indexOf(token) >= 0).toBe(true);
  });
}

function desenhar(elemento) {
  window.matchMedia = function media() {
    return {
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    };
  };
  return render(React.createElement(React.StrictMode, null, elemento));
}

describe("grade e topbar", () => {
  it("a fileira da grade e a casca", () => {
    desenhar(
      React.createElement(AgendaCalendarGrid, {
        agenda: {
          monthLabel: "Maio",
          goPrevMonth() {},
          goNextMonth() {},
          goToToday() {},
          monthVisibleCount: 0,
          calendarCells: [],
          appointmentsByDate: {},
          appointmentsByDateRaw: {},
          selectedDay: "2026-05-01",
          todayIso: "2026-05-27",
        },
      }),
    );
    const fileira = screen.getByRole("row");
    temTokens(fileira.className, [
      "grid",
      "shrink-0",
      "grid-cols-7",
      "uppercase",
      "tracking-wide",
      "text-ink-500",
    ]);
    const casca = screen.getByRole("heading", { name: "Maio" }).parentElement
      .parentElement.parentElement;
    temTokens(casca.className, [
      "flex",
      "h-full",
      "min-h-0",
      "flex-1",
      "flex-col",
      "rounded-2xl",
      "shadow-agenda-sm",
    ]);
  });

  it("o cabecalho e o titulo da topbar", () => {
    desenhar(
      React.createElement(AgendaTopbar, {
        viewMode: "grid",
        onChangeViewMode() {},
      }),
    );
    const titulo = screen.getByRole("heading", { name: "Agenda" });
    temTokens(titulo.className, [
      "font-display",
      "leading-tight",
      "text-ink-900",
      "lg:sr-only",
    ]);
    temTokens(titulo.parentElement.parentElement.className, [
      "flex",
      "shrink-0",
      "flex-col",
      "gap-3",
      "lg:items-center",
    ]);
  });
});
