import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlanoItemEditModal } from "./PlanoItemEditModal.jsx";

const ITEM = {
  id: "i1",
  catalogoNome: "Toxina",
  catalogoProcedimentoSaudeId: 7,
  valorOrcado: 150.5,
  dataPlanejada: "2026-03-10T00:00:00",
};

function abrir(extra = {}) {
  const props = {
    open: true,
    item: ITEM,
    catalogoOptions: [{ id: "9", nomeProcedimento: "Peeling" }],
    catalogoLoading: false,
    mutating: false,
    onClose: vi.fn(),
    onSave: vi.fn(),
    ...extra,
  };
  const view = render(<PlanoItemEditModal {...props} />);
  return { ...view, props };
}
const campoNome = () => screen.getByPlaceholderText(/Buscar procedimento/);
const campoValor = () => screen.getByPlaceholderText("Valor orçado (R$)");
const campoData = (c) => c.querySelector('input[type="date"]');
const aplicar = () => screen.getByRole("button", { name: "Aplicar" });

describe("rede 2 - edicao do item do plano", () => {
  it("abre como dialogo com titulo e preenche os campos do item", () => {
    const { container } = abrir();
    const dialogo = screen.getByRole("dialog");
    expect(dialogo.getAttribute("aria-modal")).toBe("true");
    expect(dialogo.getAttribute("aria-labelledby")).toBe(
      "plano-item-edit-title",
    );
    expect(screen.getByText("Editar procedimento").id).toBe(
      "plano-item-edit-title",
    );
    expect(campoNome().value).toBe("Toxina");
    expect(campoValor().value).toBe("150,50");
    expect(campoData(container).value).toBe("2026-03-10");
    expect(aplicar().disabled).toBe(false);
  });

  it("aplicar entrega catalogo, nome, valor e data", () => {
    const { props } = abrir();
    fireEvent.click(aplicar());
    expect(props.onSave).toHaveBeenCalledWith({
      catalogoProcedimentoSaudeId: "7",
      catalogoNome: "Toxina",
      valorOrcado: 150.5,
      dataPlanejada: "2026-03-10",
    });
  });

  it("valor e data editados seguem no que e salvo", () => {
    const { props, container } = abrir();
    fireEvent.change(campoValor(), { target: { value: "20000" } });
    expect(campoValor().value).toBe("200,00");
    fireEvent.change(campoData(container), { target: { value: "2026-04-01" } });
    fireEvent.click(aplicar());
    expect(props.onSave).toHaveBeenCalledWith({
      catalogoProcedimentoSaudeId: "7",
      catalogoNome: "Toxina",
      valorOrcado: 200,
      dataPlanejada: "2026-04-01",
    });
  });

  it("sem valor e sem data salva nulos", () => {
    const { props, container } = abrir();
    fireEvent.change(campoValor(), { target: { value: "" } });
    fireEvent.change(campoData(container), { target: { value: "" } });
    fireEvent.click(aplicar());
    expect(props.onSave).toHaveBeenCalledWith({
      catalogoProcedimentoSaudeId: "7",
      catalogoNome: "Toxina",
      valorOrcado: null,
      dataPlanejada: null,
    });
  });

  it("digitar no nome solta o vinculo ao catalogo e trava o Aplicar", () => {
    const { props } = abrir();
    fireEvent.change(campoNome(), { target: { value: "Toxin" } });
    expect(aplicar().disabled).toBe(true);
    fireEvent.click(aplicar());
    expect(props.onSave).not.toHaveBeenCalled();
  });

  it("item sem catalogo nasce com o Aplicar travado e campos vazios", () => {
    const { container } = abrir({
      item: { id: "i2", dataPlanejada: null, valorOrcado: null },
    });
    expect(campoNome().value).toBe("");
    expect(campoValor().value).toBe("");
    expect(campoData(container).value).toBe("");
    expect(aplicar().disabled).toBe(true);
  });

  it("item sem id usa tempId e aceita ausencia de onSave", () => {
    abrir({
      item: {
        tempId: "t1",
        catalogoNome: "X",
        catalogoProcedimentoSaudeId: "3",
      },
      onSave: undefined,
    });
    expect(() => fireEvent.click(aplicar())).not.toThrow();
  });

  it("escolher uma linha do catalogo religa o vinculo e salva o novo id", () => {
    const { props } = abrir({
      item: { id: "i3", catalogoNome: "", valorOrcado: null },
    });
    fireEvent.change(campoNome(), { target: { value: "Peel" } });
    fireEvent.mouseDown(screen.getByText("Peeling"));
    fireEvent.click(screen.getByText("Peeling"));
    expect(aplicar().disabled).toBe(false);
    fireEvent.click(aplicar());
    expect(props.onSave).toHaveBeenCalledWith({
      catalogoProcedimentoSaudeId: "9",
      catalogoNome: "Peeling",
      valorOrcado: null,
      dataPlanejada: null,
    });
  });

  it("Fechar e Cancelar chamam onClose", () => {
    const { props } = abrir();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it("clicar no fundo fecha; clicar dentro do cartao nao fecha", () => {
    const { props } = abrir();
    fireEvent.click(screen.getByText("Editar procedimento"));
    expect(props.onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("dialog"));
    expect(props.onClose).toHaveBeenCalledTimes(1);
  });

  it("mutating trava os campos e os botoes de acao", () => {
    const { container } = abrir({ mutating: true });
    expect(campoNome().disabled).toBe(true);
    expect(campoValor().disabled).toBe(true);
    expect(campoData(container).disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Cancelar" }).disabled).toBe(
      true,
    );
    expect(aplicar().disabled).toBe(true);
    expect(screen.getByRole("button", { name: "Fechar" }).disabled).toBe(false);
  });

  it("catalogoLoading trava so o nome", () => {
    const { container } = abrir({ catalogoLoading: true });
    expect(campoNome().disabled).toBe(true);
    expect(campoValor().disabled).toBe(false);
    expect(campoData(container).disabled).toBe(false);
    expect(aplicar().disabled).toBe(false);
  });

  it("trocar de item remonta o formulario com os dados do novo item", () => {
    const { rerender, props } = abrir();
    fireEvent.change(campoValor(), { target: { value: "999" } });
    rerender(
      <PlanoItemEditModal
        {...props}
        item={{
          id: "i9",
          catalogoNome: "Outro",
          catalogoProcedimentoSaudeId: 1,
          valorOrcado: 10,
        }}
      />,
    );
    expect(campoNome().value).toBe("Outro");
    expect(campoValor().value).toBe("10,00");
  });

  it("mesmo item reaberto com dados novos mantem o que o usuario digitou", () => {
    const { rerender, props } = abrir();
    fireEvent.change(campoValor(), { target: { value: "999" } });
    rerender(
      <PlanoItemEditModal {...props} item={{ ...ITEM, valorOrcado: 1 }} />,
    );
    expect(campoValor().value).toBe("9,99");
  });

  it("aberto sem item nao desenha", () => {
    const { container } = abrir({ item: null });
    expect(container.firstChild).toBeNull();
  });
});
