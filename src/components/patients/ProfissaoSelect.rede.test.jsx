import React from "react";
import { render, screen } from "@testing-library/react";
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
});
