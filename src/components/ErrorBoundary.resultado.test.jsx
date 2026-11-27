import { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ErrorBoundary } from "./ErrorBoundary.jsx";

function FilhoQueCai() {
  throw new Error("falha de ensaio");
}

describe("ErrorBoundary", () => {
  it("mostra o titulo, a explicacao, a mensagem e o botao de recarregar", () => {
    const erroNoConsole = vi
      .spyOn(console, "error")
      .mockImplementation(() => {});
    const recarregar = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload: recarregar });

    render(
      <StrictMode>
        <ErrorBoundary>
          <FilhoQueCai />
        </ErrorBoundary>
      </StrictMode>,
    );

    expect(
      screen.getByRole("heading", { name: "O app encontrou um erro" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Evitamos a tela em branco e mantivemos o sistema ativo. Tente recarregar.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("falha de ensaio")).toBeInTheDocument();
    screen.getByRole("button", { name: "Recarregar" }).click();
    expect(recarregar).toHaveBeenCalledTimes(1);

    erroNoConsole.mockRestore();
    vi.unstubAllGlobals();
  });

  it("devolve o filho quando nao ha queda", () => {
    render(
      <StrictMode>
        <ErrorBoundary>
          <p>filho estavel</p>
        </ErrorBoundary>
      </StrictMode>,
    );
    expect(screen.getByText("filho estavel")).toBeInTheDocument();
  });
});
