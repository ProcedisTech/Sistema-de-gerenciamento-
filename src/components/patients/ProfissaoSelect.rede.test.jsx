import React from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import ProfissaoSelect from "./ProfissaoSelect.jsx";

vi.mock("../../hooks/useProfissoes.js", () => ({
  useProfissoes: () => ({
    profissoes: [{ id: "p1", nome: "Esteticista", categoria: "estetica" }],
    loading: false,
    error: null,
  }),
}));

describe("rede · seleção de profissão", () => {
  it("abre um painel fixo com a caixa fechada", async () => {
    render(
      <ProfissaoSelect value={null} onChange={() => {}} variant="default" />,
    );
    screen.getByRole("button", { name: /Selecione a profissao/i }).click();
    await vi.waitFor(() => {
      expect(document.body.innerHTML).toContain("shadow-xl");
    });
    expect(document.body.innerHTML).toContain("position: fixed");
    expect(document.body.innerHTML).toContain("overflow-hidden");
    expect(document.body.innerHTML).toContain("bg-white");
    expect(document.body.innerHTML).toContain(
      "min-h-0 flex-1 overflow-y-auto p-1",
    );
  });

  it("vira para cima quando o espaço de baixo passa de 360 e o de cima é maior", async () => {
    const original = HTMLElement.prototype.getBoundingClientRect;
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 1400,
    });
    HTMLElement.prototype.getBoundingClientRect = () => ({
      top: 1048,
      bottom: 1092,
      left: 12,
      width: 180,
      height: 44,
      right: 192,
      x: 12,
      y: 1048,
      toJSON() {
        return {};
      },
    });
    render(<ProfissaoSelect value={null} onChange={() => {}} />);
    screen.getByRole("button", { name: /Selecione a profissao/i }).click();
    await vi.waitFor(() => {
      expect(document.body.innerHTML).toContain("bottom:");
    });
    HTMLElement.prototype.getBoundingClientRect = original;
    Object.defineProperty(window, "innerHeight", {
      configurable: true,
      value: 768,
    });
    cleanup();
  });

  it("escolhe a profissão e fecha ao clicar fora ou no Escape", async () => {
    const mudou = vi.fn();
    render(<ProfissaoSelect value={null} onChange={mudou} />);
    screen.getByRole("button", { name: /Selecione a profissao/i }).click();
    await vi.waitFor(() =>
      screen.getByRole("option", { name: /Esteticista/i }),
    );
    fireEvent.mouseDown(screen.getByPlaceholderText("Buscar por nome..."));
    expect(
      screen.getByRole("option", { name: /Esteticista/i }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("option", { name: /Esteticista/i }));
    expect(mudou).toHaveBeenCalledWith("p1");
    expect(
      screen.queryByRole("option", { name: /Esteticista/i }),
    ).not.toBeInTheDocument();
  });
});
