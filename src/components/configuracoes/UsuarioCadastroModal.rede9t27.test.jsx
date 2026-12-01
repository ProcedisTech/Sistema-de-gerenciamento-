// Rede de caixa-preta: estrutura da janela do cadastro (portal, tipos de botão, ícones).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./PerfilProfissionalPanel", () => {
  const Falso = () => <div data-testid="painel" />;
  return { default: Falso, PerfilProfissionalPanel: Falso };
});

import UsuarioCadastroModal from "./UsuarioCadastroModal";

afterEach(cleanup);

describe("UsuarioCadastroModal (estrutura)", () => {
  it("sai por portal no body, com o painel dentro da área rolável do diálogo", () => {
    const { container, baseElement } = render(<UsuarioCadastroModal />);
    expect(container.childElementCount).toBe(0);
    const janela = screen.getByRole("dialog");
    const raiz = janela.parentElement;
    expect(raiz.parentElement).toBe(baseElement);
    expect(raiz.children).toHaveLength(2);
    expect(raiz.lastElementChild).toBe(janela);
    expect(janela.children).toHaveLength(2);
    expect(janela.lastElementChild.tagName).toBe("DIV");
    expect(screen.getByTestId("painel").parentElement).toBe(
      janela.lastElementChild,
    );
  });

  it("três botões type=button, ícone no fechar e subtítulo em parágrafo", () => {
    render(<UsuarioCadastroModal />);
    for (const name of [
      "Fechar cadastro pelo fundo",
      "Fechar cadastro do usuário",
      "Editar",
    ]) {
      expect(screen.getByRole("button", { name })).toHaveAttribute(
        "type",
        "button",
      );
    }
    const fechar = screen.getByRole("button", {
      name: "Fechar cadastro do usuário",
    });
    expect(fechar.children).toHaveLength(1);
    expect(fechar.firstElementChild.tagName).toBe("svg");
    expect(fechar.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("Visualização dos dados cadastrais").tagName).toBe(
      "P",
    );
  });
});
