import React from "react";
import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AgendaCalendarGrid } from "./AgendaCalendarGrid.jsx";

vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({ hhmm: "09:00", minutos: 540 }),
}));

const sha = (s) =>
  crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);

// classe longa vira tamanho + contagem de tokens + impressao digital
function marca(el) {
  const c = el.getAttribute("class") || "";
  return `${sha(c)}:${c.length}:${c.split(" ").length}`;
}

function agendaVazia() {
  return {
    monthLabel: "Maio",
    goPrevMonth() {},
    goNextMonth() {},
    goToToday() {},
    monthVisibleCount: 3,
    calendarCells: [],
    appointmentsByDate: {},
    appointmentsByDateRaw: {},
    selectedDay: "2026-05-01",
    todayIso: "2026-05-27",
  };
}

function desenhar() {
  window.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
  });
  return render(<AgendaCalendarGrid agenda={agendaVazia()} />);
}

describe("AgendaCalendarGrid: rede", () => {
  it("casca e fileira de dias mantem tag, atributos e classes", () => {
    const { container } = desenhar();
    const casca = container.firstChild;
    expect(casca.tagName).toBe("DIV");
    expect(casca.getAttributeNames()).toEqual(["class"]);
    expect(marca(casca)).toBe("ad55e366047e:100:12");
    expect(Array.from(casca.children).map((c) => c.tagName)).toEqual([
      "HEADER",
      "DIV",
      "DIV",
    ]);

    const fileira = screen.getByRole("row");
    expect(fileira.parentElement).toBe(casca);
    expect(fileira.previousElementSibling.tagName).toBe("HEADER");
    expect(fileira.tagName).toBe("DIV");
    expect(fileira.getAttributeNames().sort()).toEqual(["class", "role"]);
    expect(marca(fileira)).toBe("93cf81b911b7:111:12");
    expect(fileira.children).toHaveLength(7);
    expect(screen.getAllByRole("columnheader")).toHaveLength(7);
    expect(fileira.textContent).toBe("DomSegTerQuaQuiSexSáb");
  });

  it("html completo da grade vazia", () => {
    const { container } = desenhar();
    expect(container.innerHTML.length).toBe(3535);
    expect(sha(container.innerHTML)).toBe("0855a589c1d6");
    expect(screen.getByRole("grid").children).toHaveLength(0);
  });

  it("com entrada ligada a casca ganha a animacao com atraso", () => {
    window.matchMedia = () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    });
    const { container } = render(
      <AgendaCalendarGrid agenda={agendaVazia()} showEntrance />,
    );
    const classes = container.firstChild.getAttribute("class").split(" ");
    expect(classes.slice(-2)).toEqual([
      "animate-agenda-rise",
      "agenda-delay-200",
    ]);
    expect(classes).toHaveLength(13);
  });
});
