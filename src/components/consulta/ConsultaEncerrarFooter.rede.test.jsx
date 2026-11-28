import React from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConsultaEncerrarFooter } from "./ConsultaEncerrarFooter.jsx";

describe("rede · rodapé de encerrar", () => {
  it("sem a função não desenha", () => {
    const { container } = render(<ConsultaEncerrarFooter />);
    expect(container.firstChild).toBeNull();
  });

  it("mostra Encerrar consulta e chama a função", () => {
    const encerrar = vi.fn();
    render(<ConsultaEncerrarFooter onEncerrarConsulta={encerrar} />);
    const botao = screen.getByRole("button", { name: "Encerrar consulta" });
    botao.click();
    expect(encerrar).toHaveBeenCalledTimes(1);
    expect(botao).toBeEnabled();
  });

  it("enquanto finaliza diz Encerrando... e fica desligado", () => {
    render(<ConsultaEncerrarFooter onEncerrarConsulta={vi.fn()} isFinishing />);
    const botao = screen.getByRole("button", { name: /Encerrando/ });
    expect(botao).toBeDisabled();
    expect(botao.querySelector(".animate-spin")).toBeTruthy();
  });
});
