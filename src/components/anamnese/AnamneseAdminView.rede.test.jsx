import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { AnamneseAdminView } from "./AnamneseAdminView.jsx";

describe("rede · administração da anamnese", () => {
  it("a aba de configuração mostra o acesso público no painel", () => {
    const { container } = render(<AnamneseAdminView />);
    const abas = screen.getAllByRole("button", { name: /Acesso Público/ });
    fireEvent.click(abas[0]);
    const painel = container.querySelector('[class*="lg:p-8"]');
    expect(painel).toBeTruthy();
    expect(painel.className).toContain("p-4");
    expect(painel.className).toContain("sm:p-6");
  });
});
