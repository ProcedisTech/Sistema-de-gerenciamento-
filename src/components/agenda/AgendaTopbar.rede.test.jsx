import React from "react";
import crypto from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AgendaTopbar } from "./AgendaTopbar.jsx";

vi.mock("../hooks/useAgoraDaClinica.js", () => ({
  useAgoraDaClinica: () => ({ hhmm: "09:00", minutos: 540 }),
}));

const sha = (s) =>
  crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);

function marca(el) {
  const c = el.getAttribute("class") || "";
  return `${sha(c)}:${c.length}:${c.split(" ").length}`;
}

describe("AgendaTopbar: rede", () => {
  it("cabecalho e titulo mantem tag, atributos e classes", () => {
    const { container } = render(
      <AgendaTopbar viewMode="grid" onChangeViewMode={() => {}} />,
    );
    const cab = container.firstChild;
    expect(cab.tagName).toBe("HEADER");
    expect(cab.getAttributeNames()).toEqual(["class"]);
    expect(marca(cab)).toBe("6941a7bbc02d:113:11");
    expect(Array.from(cab.children).map((c) => c.tagName)).toEqual([
      "DIV",
      "DIV",
    ]);

    const h1 = screen.getByRole("heading", { name: "Agenda" });
    expect(h1.tagName).toBe("H1");
    expect(h1.getAttributeNames().sort()).toEqual(["class", "style"]);
    expect(marca(h1)).toBe("40a028d73ce7:72:6");
    expect(h1.getAttribute("style")).toBe(
      'font-variation-settings: "wdth" 90;',
    );
    expect(h1.parentElement.parentElement).toBe(cab);
  });

  it("html completo com valores padrao", () => {
    const { container } = render(
      <AgendaTopbar viewMode="grid" onChangeViewMode={() => {}} />,
    );
    expect(container.innerHTML.length).toBe(2361);
    expect(sha(container.innerHTML)).toBe("6eff0ee96ff5");
    expect(screen.getByText("Procedi")).toBeTruthy();
    expect(screen.getByText("09:00")).toBeTruthy();
  });

  it("migalha com clinica e profissional e alternancia de modo", () => {
    const muda = vi.fn();
    const sync = vi.fn();
    render(
      <AgendaTopbar
        clinicaNome="Clinica X"
        profissionalNome="Dra Y"
        viewMode="semana"
        onChangeViewMode={muda}
        onSyncWeekFromSelection={sync}
      />,
    );
    const migalha = document.querySelector("span.truncate").textContent;
    expect(migalha.startsWith("Clinica X")).toBe(true);
    expect(migalha.endsWith("Dra Y")).toBe(true);
    expect(migalha).toHaveLength("Clinica X".length + 3 + "Dra Y".length);
    const botoes = screen.getAllByRole("button");
    expect(botoes).toHaveLength(3);
    expect(botoes.map((b) => b.getAttribute("aria-pressed"))).toEqual([
      "false",
      "true",
      "false",
    ]);
    fireEvent.click(botoes[1]);
    expect(sync).toHaveBeenCalledTimes(1);
    expect(muda).toHaveBeenLastCalledWith("semana");
    fireEvent.click(botoes[2]);
    expect(sync).toHaveBeenCalledTimes(1);
    expect(muda).toHaveBeenLastCalledWith("list");
  });
});
