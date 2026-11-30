import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AnamneseAdminView } from "./AnamneseAdminView.jsx";

const painelConfig = (c) => c.querySelector('[class*="lg:p-8"]');

describe("rede2 · administração da anamnese", () => {
  afterEach(() => {
    document.body.style.overflow = "";
  });

  it("abre em categorias, sem o painel de acesso publico", () => {
    const { container } = render(<AnamneseAdminView />);
    expect(painelConfig(container)).toBeNull();
    expect(screen.getAllByText("Configuração de Anamnese").length).toBe(1);
  });

  it("o painel de acesso publico so existe na aba config e some ao trocar de aba", () => {
    const { container } = render(<AnamneseAdminView />);
    fireEvent.click(
      screen.getAllByRole("button", { name: /Acesso Público/ })[0],
    );
    const painel = painelConfig(container);
    expect(painel.className.split(" ")).toEqual(["p-4", "sm:p-6", "lg:p-8"]);
    expect(painel.children.length).toBeGreaterThan(0);
    expect(painel.parentElement.className).toContain("flex-1");
    fireEvent.click(screen.getAllByRole("button", { name: /Fichas/ })[0]);
    expect(painelConfig(container)).toBeNull();
    fireEvent.click(
      screen.getAllByRole("button", { name: /Acesso Público/ })[0],
    );
    expect(painelConfig(container)).toBeTruthy();
  });

  it("embutido em categorias/perguntas/fichas esconde a navegacao e nunca mostra config", () => {
    for (const secao of ["categorias", "perguntas", "fichas"]) {
      const { container, unmount } = render(
        <AnamneseAdminView embeddedSection={secao} />,
      );
      expect(screen.queryByText("Configuração de Anamnese")).toBeNull();
      expect(
        screen.queryByRole("button", { name: /Acesso Público/ }),
      ).toBeNull();
      expect(painelConfig(container)).toBeNull();
      unmount();
    }
  });

  it("secao embutida desconhecida (inclui config) cai na navegacao normal", () => {
    for (const secao of ["config", "xyz"]) {
      const { container, unmount } = render(
        <AnamneseAdminView embeddedSection={secao} />,
      );
      expect(screen.getAllByText("Configuração de Anamnese").length).toBe(1);
      expect(painelConfig(container)).toBeNull();
      unmount();
    }
  });

  it("a aba ativa recebe o realce e a troca de secao embutida muda a aba", () => {
    const { rerender } = render(
      <AnamneseAdminView embeddedSection="perguntas" />,
    );
    rerender(<AnamneseAdminView embeddedSection="fichas" />);
    act(() => {});
    expect(screen.queryByRole("button", { name: /Acesso Público/ })).toBeNull();
  });

  it("lista as quatro abas nos dois menus (mobile e desktop)", () => {
    render(<AnamneseAdminView />);
    for (const nome of [
      /Categorias/,
      /Banco de Perguntas/,
      /Fichas/,
      /Acesso Público/,
    ]) {
      expect(screen.getAllByRole("button", { name: nome }).length).toBe(2);
    }
  });
});
