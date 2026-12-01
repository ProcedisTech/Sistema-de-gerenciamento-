import { createHash } from "node:crypto";
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaCalendarDayCell } from "./AgendaCalendarDayCell";
import { AGENDA_SELECTED_DAY_CELL } from "./agendaSelectionStyles.js";
import { getEventDisplayLabel } from "../../utils/agendaDayInsights.js";

const CELL = { iso: "2026-03-10", day: 10, inCurrentMonth: true };
const GLOW_HOJE = "shadow-[0_0_6px_rgba(45,212,191,0.8)]";

function ag(id, hora, extra = {}) {
  return {
    id,
    horaInicio: hora,
    status: "confirmado",
    paciente: `Pac ${id}`,
    ...extra,
  };
}

function montar(props = {}) {
  const fns = {
    onSelectDay: vi.fn(),
    onMoveSelectedDay: vi.fn(),
    onMouseEnter: vi.fn(),
    onMouseLeave: vi.fn(),
  };
  const r = render(
    <AgendaCalendarDayCell
      cell={CELL}
      dayAppointments={[]}
      monthLabel="marco"
      {...fns}
      {...props}
    />,
  );
  return {
    ...r,
    ...fns,
    cel: () => screen.getByRole("gridcell", { hidden: true }),
  };
}

describe("AgendaCalendarDayCell (rede)", () => {
  it("dia fora do mes: div inerte so com o numero", () => {
    const { cel, container } = montar({
      isOutside: true,
      showEntrance: true,
      cellIndex: 4,
    });
    const el = cel();
    expect(el.tagName).toBe("DIV");
    expect(el.getAttribute("aria-hidden")).toBe("true");
    expect(el.textContent).toBe("10");
    expect(el.className).toContain("opacity-40");
    expect(el.className).toContain("animate-agenda-rise-cells");
    expect(el.style.getPropertyValue("--cell-index")).toBe("4");
    expect(container.querySelector("button")).toBeNull();
  });

  it("dia fora do mes sem entrada: sem animacao nem variavel", () => {
    const { cel } = montar({ isOutside: true });
    expect(cel().className).not.toContain("animate-agenda-rise-cells");
    expect(cel().style.getPropertyValue("--cell-index")).toBe("");
  });

  it("botao com aria-label, tabIndex e estados", () => {
    const { cel } = montar({
      dayAppointments: [ag(1, "09:00"), ag(2, "08:00")],
    });
    const el = cel();
    expect(el.tagName).toBe("BUTTON");
    expect(el.getAttribute("type")).toBe("button");
    expect(el.getAttribute("aria-label")).toBe("10 de marco, 2 agendamento(s)");
    expect(el.hasAttribute("aria-selected")).toBe(false); // isSelected indefinido
    expect(el.tabIndex).toBe(-1);
  });

  it("isSelected false explicito vira aria-selected=false", () => {
    const { cel } = montar({ isSelected: false });
    expect(cel().getAttribute("aria-selected")).toBe("false");
  });

  it("selecionado: tabIndex 0, classe de selecao, pilula branca", () => {
    const { cel } = montar({
      isSelected: true,
      dayAppointments: [ag(1, "09:00")],
    });
    const el = cel();
    expect(el.getAttribute("aria-selected")).toBe("true");
    expect(el.tabIndex).toBe(0);
    expect(el.className).toContain(AGENDA_SELECTED_DAY_CELL);
    expect(el.querySelector(".bg-white\\/20")).not.toBeNull();
  });

  it.each([
    ["isHovered", { isHovered: true }, "shadow-agenda-sm"],
    ["isToday", { isToday: true }, "bg-vivid-teal-50"],
    ["isEmptyFilter", { isEmptyFilter: true }, "opacity-60"],
    ["padrao", {}, "hover:bg-white"],
  ])("classe por estado: %s", (_n, props, trecho) => {
    const { cel } = montar(props);
    expect(cel().className).toContain(trecho);
    expect(cel().className).not.toContain("-translate-y-px");
  });

  it("precedencia: selecionado vence hover e hoje; hover vence hoje", () => {
    const a = montar({ isSelected: true, isHovered: true, isToday: true });
    expect(a.cel().className).toContain("-translate-y-px");
    expect(a.cel().className).not.toContain("z-10 border-ink-200");
    a.unmount();
    const b = montar({ isHovered: true, isToday: true });
    expect(b.cel().className).toContain("z-10 border-ink-200");
    expect(b.cel().className).not.toContain("bg-vivid-teal-50");
  });

  it("entrada animada so no mes corrente", () => {
    const a = montar({ showEntrance: true, cellIndex: 7 });
    expect(a.cel().className).toContain("animate-agenda-rise-cells");
    expect(a.cel().style.getPropertyValue("--cell-index")).toBe("7");
    a.unmount();
    const b = montar({
      showEntrance: true,
      cell: { ...CELL, inCurrentMonth: false },
    });
    expect(b.cel().className).not.toContain("animate-agenda-rise-cells");
    expect(b.cel().style.getPropertyValue("--cell-index")).toBe("0");
    b.unmount();
    const c = montar({});
    expect(c.cel().style.getPropertyValue("--cell-index")).toBe("");
  });

  it("marcador de hoje so quando hoje e nao selecionado", () => {
    const a = montar({ isToday: true });
    expect(a.cel().innerHTML).toContain(GLOW_HOJE);
    a.unmount();
    const b = montar({ isToday: true, isSelected: true });
    expect(b.cel().innerHTML).not.toContain(GLOW_HOJE);
  });

  it("contagem aparece com eventos; filtro vazio troca a contagem por traco", () => {
    const a = montar({
      isEmptyFilter: true,
      dayAppointments: [ag(1, "09:00")],
    });
    expect(a.cel().querySelector("span.rounded-full.px-1")).toBeNull();
    expect(
      a.cel().querySelector("span.text-ink-400").textContent.trim().length,
    ).toBe(1);
    a.unmount();
    const b = montar({ dayAppointments: [ag(1, "09:00"), ag(2, "10:00")] });
    expect(b.cel().querySelector("span.rounded-full.px-1").textContent).toBe(
      "2",
    );
    b.unmount();
    const c = montar({});
    expect(c.cel().querySelector("span.rounded-full.px-1")).toBeNull();
  });

  it("lista ate 3 eventos ordenados por hora, com hora normalizada e '+ N mais'", () => {
    const itens = [
      ag(1, "9:5"),
      ag(2, "08:00"),
      ag(3, undefined),
      ag(4, "11:30"),
      ag(5, "12:00"),
    ];
    const { cel } = montar({ dayAppointments: itens });
    const txt = cel().textContent;
    expect(txt).toContain("00:00");
    expect(txt).toContain("08:00");
    expect(txt).toContain("09:05");
    expect(txt).not.toContain("11:30");
    expect(txt).not.toContain("12:00");
    expect(txt.indexOf("00:00")).toBeLessThan(txt.indexOf("08:00"));
    expect(txt.indexOf("08:00")).toBeLessThan(txt.indexOf("09:05"));
    expect(screen.getByText("+ 2 mais")).toBeTruthy();
    expect(txt).toContain(getEventDisplayLabel(itens[1]));
  });

  it("ate 3 eventos nao mostra '+ N mais'; bloqueio usa rotulo proprio", () => {
    const itens = [
      ag(1, "08:00"),
      ag(2, "09:00", { tipo: "bloqueio" }),
      ag(3, "10:00"),
    ];
    const { cel } = montar({ dayAppointments: itens });
    expect(cel().textContent).not.toContain("mais");
    expect(cel().textContent).toContain(getEventDisplayLabel(itens[1]));
  });

  it("barra de carga: um segmento por status com flex proporcional", () => {
    const itens = [
      ag(1, "08:00"),
      ag(2, "09:00"),
      ag(3, "10:00", { status: "pendente" }),
    ];
    const { cel } = montar({ dayAppointments: itens });
    const barra = cel().querySelector("div.mt-auto");
    expect(barra).not.toBeNull();
    const flex = [...barra.children].map((s) => Number(s.style.flexGrow));
    expect(flex.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 5);
    expect(flex.slice().sort()).toEqual([1 / 3, 2 / 3]);
  });

  it("selecionado: segmentos da barra ganham opacity-90; sem eventos nao ha barra", () => {
    const a = montar({ isSelected: true, dayAppointments: [ag(1, "08:00")] });
    expect(a.cel().querySelector("div.mt-auto > span").className).toContain(
      "opacity-90",
    );
    a.unmount();
    const b = montar({});
    expect(b.cel().querySelector("div.mt-auto")).toBeNull();
  });

  it("previa so com showPreview", () => {
    const preview = <i data-testid="prev" />;
    const a = montar({ previewNode: preview });
    expect(screen.queryByTestId("prev")).toBeNull();
    a.unmount();
    montar({ previewNode: preview, showPreview: true });
    expect(screen.getByTestId("prev")).toBeTruthy();
  });

  it("clique e mouse chamam os callbacks", () => {
    const { cel, onSelectDay, onMouseEnter, onMouseLeave } = montar();
    fireEvent.click(cel());
    expect(onSelectDay).toHaveBeenCalledWith("2026-03-10");
    fireEvent.mouseEnter(cel());
    expect(onMouseEnter).toHaveBeenCalledTimes(1);
    fireEvent.mouseLeave(cel());
    expect(onMouseLeave).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["ArrowRight", 1],
    ["ArrowLeft", -1],
    ["ArrowDown", 7],
    ["ArrowUp", -7],
  ])(
    "teclado %s move o dia selecionado em %i e previne padrao",
    (key, delta) => {
      const { cel, onMoveSelectedDay, onSelectDay } = montar();
      expect(fireEvent.keyDown(cel(), { key })).toBe(false);
      expect(onMoveSelectedDay).toHaveBeenCalledWith(delta);
      expect(onSelectDay).not.toHaveBeenCalled();
    },
  );

  it("Enter seleciona o dia; outra tecla nao faz nada", () => {
    const { cel, onSelectDay, onMoveSelectedDay } = montar();
    fireEvent.keyDown(cel(), { key: "Enter" });
    expect(onSelectDay).toHaveBeenCalledWith("2026-03-10");
    onSelectDay.mockClear();
    expect(fireEvent.keyDown(cel(), { key: "a" })).toBe(true);
    expect(onSelectDay).not.toHaveBeenCalled();
    expect(onMoveSelectedDay).not.toHaveBeenCalled();
  });

  it("memo: so re-renderiza quando muda uma prop comparada", () => {
    const itens = [ag(1, "08:00")];
    const base = {
      cell: CELL,
      dayAppointments: itens,
      monthLabel: "marco",
      onSelectDay: vi.fn(),
      onMoveSelectedDay: vi.fn(),
    };
    const { rerender } = render(<AgendaCalendarDayCell {...base} />);
    const rotulo = () =>
      screen.getByRole("gridcell", { hidden: true }).getAttribute("aria-label");
    expect(rotulo()).toBe("10 de marco, 1 agendamento(s)");
    // monthLabel nao entra na comparacao: segue o rotulo antigo
    rerender(
      <AgendaCalendarDayCell {...base} cell={{ ...CELL }} monthLabel="abril" />,
    );
    expect(rotulo()).toBe("10 de marco, 1 agendamento(s)");
    // dayAppointments entra na comparacao
    rerender(
      <AgendaCalendarDayCell
        {...base}
        monthLabel="abril"
        dayAppointments={[...itens]}
      />,
    );
    expect(rotulo()).toBe("10 de abril, 1 agendamento(s)");
    // cell.iso entra na comparacao
    rerender(
      <AgendaCalendarDayCell
        {...base}
        monthLabel="maio"
        dayAppointments={[...itens]}
        cell={{ ...CELL, iso: "2026-03-11" }}
      />,
    );
    expect(rotulo()).toBe("10 de maio, 1 agendamento(s)");
  });

  it("lista de eventos: um div entre o cabecalho e a barra, com as mesmas classes em qualquer estado", () => {
    for (const props of [{}, { isSelected: true }, { isEmptyFilter: true }]) {
      const a = montar({ ...props, dayAppointments: [ag(1, "08:00")] });
      const [, lista, barra] = a.cel().children;
      expect(a.cel().children).toHaveLength(3);
      expect(lista.getAttributeNames()).toEqual(["class"]);
      expect(lista.textContent).toContain("08:00");
      expect(barra.className).toContain("mt-auto");
      const classes = [...lista.classList].sort();
      expect(classes).toHaveLength(7);
      expect(createHash("sha1").update(classes.join(" ")).digest("hex")).toBe(
        "e6ffaf1b6cb3504174ec1923fcf337f08edddf07",
      );
      a.unmount();
    }
    // sem eventos o div continua, vazio
    expect(montar().cel().children[1].childNodes).toHaveLength(0);
  });
});
