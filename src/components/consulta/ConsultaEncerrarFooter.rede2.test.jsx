import React from "react";
import { createHash } from "node:crypto";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConsultaEncerrarFooter } from "./ConsultaEncerrarFooter.jsx";

const digital = (t) => createHash("sha1").update(t).digest("hex").slice(0, 10);

describe("rede: rodape de encerrar (aparencia)", () => {
  it("botao normal: tipo, texto, classe", () => {
    render(<ConsultaEncerrarFooter onEncerrarConsulta={vi.fn()} />);
    const botao = screen.getByRole("button");
    expect(botao.getAttribute("type")).toBe("button");
    expect(botao.textContent).toBe("Encerrar consulta");
    expect(botao.className.length).toBe(280);
    expect(digital(botao.className)).toBe("2e868a3205");
  });

  it("botao finalizando: texto, classe, giro", () => {
    render(<ConsultaEncerrarFooter onEncerrarConsulta={vi.fn()} isFinishing />);
    const botao = screen.getByRole("button");
    expect(botao.textContent).toBe("Encerrando...");
    expect(botao.className.length).toBe(280);
    expect(digital(botao.className)).toBe("2e868a3205");
    expect(botao.querySelector("span").className).toContain("animate-spin");
  });

  it("finalizando nao chama a funcao no clique", () => {
    const encerrar = vi.fn();
    render(
      <ConsultaEncerrarFooter onEncerrarConsulta={encerrar} isFinishing />,
    );
    screen.getByRole("button").click();
    expect(encerrar).not.toHaveBeenCalled();
  });

  it("moldura: classe do conteiner", () => {
    const { container } = render(
      <ConsultaEncerrarFooter onEncerrarConsulta={vi.fn()} />,
    );
    expect(container.firstChild.className).toBe(
      "mt-8 flex justify-end border-t border-app-border pt-6",
    );
  });
});
