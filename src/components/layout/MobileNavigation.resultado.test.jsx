import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MobileNavigation } from "./MobileNavigation.jsx";
import { Stepper } from "./Stepper.jsx";

const papel = vi.hoisted(() => ({ v: {} }));
vi.mock("../../hooks/usePapel", async (orig) => ({
  ...(await orig()),
  usePapel: () => papel.v,
}));

function desenhar(elemento) {
  return render(React.createElement(React.StrictMode, null, elemento));
}

describe("equipe e passo 3", () => {
  it("a barra tem o botao Equipe", async () => {
    papel.v = {
      canSeeConfig: true,
      canSeeConfigEquipe: true,
      canSeeConfigAuditoria: true,
    };
    desenhar(
      React.createElement(MobileNavigation, {
        activeView: "pacientes",
        irParaTela() {},
        onLogout() {},
      }),
    );
    const botao = await screen.findByRole("button", { name: "Equipe" });
    expect(botao.textContent).toMatch(/Equipe/);
  });

  it("o passo 3 mostra Termos e a etapa", () => {
    desenhar(React.createElement(Stepper, { currentStep: 3 }));
    expect(screen.getByText(/Etapa 3 de 5/).textContent).toMatch(/Termos|3/);
    expect(screen.getAllByText("Termos").length > 0).toBe(true);
  });
});
