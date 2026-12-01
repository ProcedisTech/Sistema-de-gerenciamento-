import React from "react";
import {
  act,
  render,
  screen,
  waitFor,
  fireEvent,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CatalogoChipSection } from "./CatalogoChipSection.jsx";

function montar(extra = {}) {
  const props = {
    titulo: "Alergias",
    selected: [],
    onAdd: vi.fn(),
    onRemove: vi.fn(),
    onUpdateObservacao: vi.fn(),
    searchFn: vi.fn(async () => [
      {
        id: "7",
        codigo: "C7",
        nome: "Dipirona",
        tipoCodigo: "T1",
        detalhe: "det",
        encontradoPor: "sin",
      },
    ]),
    ...extra,
  };
  const r = render(<CatalogoChipSection {...props} />);
  return { props, ...r };
}
const caixa = () => screen.getByRole("textbox");
const digitar = (v) => fireEvent.change(caixa(), { target: { value: v } });

describe("rede2 chips", () => {
  it("busca, lista, escolhe e monta o chip", async () => {
    const { props } = montar();
    digitar("dip");
    expect(props.searchFn).not.toHaveBeenCalled();
    await screen.findByText("Dipirona");
    expect(props.searchFn.mock.calls).toEqual([["dip"]]);
    expect(screen.getByText("det · sin")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Dipirona/ }));
    expect(props.onAdd.mock.calls).toEqual([
      [
        {
          id: "7",
          codigo: "C7",
          nome: "Dipirona",
          observacao: "",
          tipoCodigo: "T1",
          dose: "",
          frequencia: "",
          usoContinuo: true,
          fabricanteId: null,
          fabricanteNome: null,
        },
      ],
    ]);
    expect(caixa().value).toBe("");
    expect(screen.queryByText("Dipirona")).toBeNull();
  });
  it("minQueryLength", async () => {
    const { props } = montar({ minQueryLength: 2 });
    fireEvent.focus(caixa());
    expect(screen.getByText("Digite pelo menos 2 caracteres")).toBeTruthy();
    digitar("d");
    await new Promise((r) => setTimeout(r, 450));
    expect(props.searchFn).not.toHaveBeenCalled();
    digitar("di");
    await screen.findByText("Dipirona");
    expect(screen.queryByText(/Digite pelo menos/)).toBeNull();
    fireEvent.blur(caixa());
    digitar("d");
    expect(screen.queryByText("Dipirona")).toBeNull();
  });
  it("erro e retorno nulo", async () => {
    const { props } = montar({
      searchFn: vi.fn(async () => {
        throw new Error("x");
      }),
    });
    digitar("abc");
    await waitFor(() => expect(props.searchFn).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(document.body.textContent).toBe("AlergiasNenhum item adicionado");
  });
  it("retorno nulo", async () => {
    const { props } = montar({ searchFn: vi.fn(async () => null) });
    digitar("abc");
    await waitFor(() => expect(props.searchFn).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 50));
    expect(document.body.textContent).toBe("AlergiasNenhum item adicionado");
  });
  it("foco reabre resultados", async () => {
    montar();
    digitar("dip");
    await screen.findByText("Dipirona");
    // o ouvinte de clique fora entra num efeito; com carga ele pode atrasar
    await act(async () => {});
    fireEvent.mouseDown(document.body);
    expect(screen.queryByText("Dipirona")).toBeNull();
    fireEvent.focus(caixa());
    expect(screen.queryByText("Dipirona")).toBeTruthy();
  });
  it("selecionado ja adicionado, chip, remover, painel", async () => {
    const user = userEvent.setup();
    const { props } = montar({
      selected: [
        {
          id: "7",
          nome: "Dipirona",
          observacao: "ob",
          tipoCodigo: "T1",
          origemDeclaracao: "PACIENTE_DECLAROU",
        },
      ],
      tiposByCodigo: { T1: "Tipo um" },
      renderChipExtra: (i) => <i>extra-{i.id}</i>,
    });
    expect(screen.getByText("declarado pela paciente")).toBeTruthy();
    expect(screen.getByText("Tipo um")).toBeTruthy();
    digitar("dip");
    await screen.findByText("já adicionado");
    expect(screen.getByRole("button", { name: /Dipirona/ }).disabled).toBe(
      true,
    );
    await user.click(screen.getByTitle("Editar observação"));
    expect(screen.getByText("extra-7")).toBeTruthy();
    const obs = screen.getByPlaceholderText("ex.: reação grave");
    fireEvent.change(obs, { target: { value: "zz" } });
    expect(props.onUpdateObservacao.mock.calls).toEqual([["7", "zz"]]);
    fireEvent.blur(obs, { relatedTarget: document.body });
    expect(screen.queryByText("extra-7")).toBeNull();
    await user.click(screen.getByTitle("Editar observação"));
    await user.click(screen.getByTitle("Remover"));
    expect(props.onRemove).toHaveBeenCalledWith("7");
    expect(screen.queryByText("extra-7")).toBeNull();
  });
  it("somente leitura", () => {
    montar({
      readOnly: true,
      selected: [
        {
          id: "1",
          nome: "A",
          observacao: " o ",
          dose: "5mg",
          frequencia: "2x",
          usoContinuo: false,
          tipoCodigo: "T",
        },
      ],
      tiposByCodigo: { T: "Tp" },
    });
    expect(document.body.textContent).toBe(
      "AlergiasATpo · Dose: 5mg · Freq.: 2x · Uso não contínuo",
    );
    expect(screen.queryByRole("textbox")).toBeNull();
  });
  it("vazios", () => {
    montar({ readOnly: true });
    expect(document.body.textContent).toBe("AlergiasNenhum item registrado");
  });
  it("vazio edicao", () => {
    montar();
    expect(document.body.textContent).toBe("AlergiasNenhum item adicionado");
  });
});
