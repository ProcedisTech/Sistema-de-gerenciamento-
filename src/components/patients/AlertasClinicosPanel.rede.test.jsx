import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import "@testing-library/jest-dom";
import { UtensilsCrossed } from "lucide-react";
import {
  AlertasClinicosPanel,
  AlertasGroupCards,
} from "./AlertasClinicosPanel.jsx";

describe("rede · painel de alertas", () => {
  it("modo hub vazio mostra o resumo e o zero de alergia alimentar", () => {
    render(
      <AlertasClinicosPanel
        variant="hub"
        resumo={{
          temVigente: true,
          alergiasAlimentares: [],
          alergiasPrincipioAtivo: [],
          medicamentosEmUso: [],
          condicoesSaude: [],
          declaracoesCriticas: [],
          declaracoesDemais: [],
        }}
      />,
    );
    expect(
      screen.getByRole("group", { name: "Resumo clínico do paciente" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /0 Alergia alimentar/ }),
    ).toBeInTheDocument();
  });

  it("a grade dos grupos usa duas colunas e quatro no sm", () => {
    const { container } = render(
      <AlertasGroupCards
        groups={[
          {
            secao: "alergias",
            label: "Alimentar",
            color: "amber",
            Icon: UtensilsCrossed,
            items: [{ key: "1", label: "Camarao" }],
          },
        ]}
      />,
    );
    expect(container.innerHTML).toContain("grid-cols-2");
    expect(container.innerHTML).toContain("sm:grid-cols-4");
    expect(screen.getByText("Camarao")).toBeInTheDocument();
  });

  it("modo sidebar também monta", () => {
    const { container } = render(
      <AlertasClinicosPanel variant="sidebar" resumo={{ temVigente: false }} />,
    );
    expect(container.firstChild).toBeTruthy();
  });

  it("carregando mostra um spinner", () => {
    const { container } = render(
      <AlertasClinicosPanel variant="hub" isLoading resumo={null} />,
    );
    expect(container.querySelector(".animate-spin")).toBeTruthy();
  });
});
