// Rede de caixa-preta (lote 9T-30): busca, escolha, chip e somente leitura.
import React, { useState } from "react";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogoChipSection } from "./CatalogoChipSection.jsx";

const ITEM = { id: "9", nome: "Nn", fabricanteId: 5, fabricanteNome: "F" };
const busca = vi.fn(async () => [ITEM]);
const adicionou = vi.fn();

function Pai(extra) {
  const [sel, setSel] = useState([]);
  return (
    <CatalogoChipSection
      titulo="T"
      selected={sel}
      onAdd={(i) => {
        adicionou(i);
        setSel((s) => [...s, i]);
      }}
      onRemove={() => {}}
      onUpdateObservacao={() => {}}
      searchFn={busca}
      {...extra}
    />
  );
}
const caixa = () => screen.getAllByRole("textbox")[0];
const digitar = (v) => fireEvent.change(caixa(), { target: { value: v } });
const passar = (ms = 300) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  busca.mockClear();
  adicionou.mockClear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("CatalogoChipSection · lote 9T-30", () => {
  it("a caixa guarda o texto cru e a busca vai aparada, depois de 300 ms, inclusive vazia", async () => {
    render(<Pai />);
    digitar("  ab ");
    expect(caixa().value).toBe("  ab ");
    await passar(299);
    expect(busca).not.toHaveBeenCalled();
    await passar(1);
    digitar("   ");
    await passar();
    expect(busca.mock.calls).toEqual([["ab"], [""]]);
  });

  it("o mínimo de caracteres conta o texto aparado", async () => {
    render(<Pai minQueryLength={2} />);
    digitar(" a ");
    await passar();
    expect(busca).not.toHaveBeenCalled();
  });

  it("escolher abre o painel do chip, zera o fabricante e não cancela a busca pendente", async () => {
    render(<Pai />);
    digitar("ab");
    await passar();
    digitar("abc");
    fireEvent.click(screen.getByRole("button", { name: /Nn/ }));
    expect(adicionou.mock.calls[0][0]).toMatchObject({
      fabricanteId: null,
      fabricanteNome: null,
    });
    expect(screen.getByTitle("Recolher")).toBeTruthy();
    await passar();
    expect(busca.mock.calls.at(-1)).toEqual(["abc"]);
  });

  it("o chip fica largo só com o painel aberto", () => {
    render(<Pai selected={[{ id: "1", nome: "A" }]} />);
    const chip = screen
      .getByTitle("Editar observação")
      .closest("div").parentElement;
    const classes = () => [...chip.classList].sort();
    const fechado = [
      "bg-slate-50",
      "border",
      "border-slate-200",
      "flex",
      "flex-col",
      "overflow-hidden",
      "rounded-lg",
    ];
    expect(classes()).toEqual(fechado);
    fireEvent.click(screen.getByTitle("Editar observação"));
    expect(classes()).toEqual([...fechado, "w-full"].sort());
  });

  it("somente leitura mostra o fabricante aparado entre observação e dose; em branco some", () => {
    const chip = (id, fabricanteNome) => ({
      id,
      nome: id,
      observacao: "ob",
      fabricanteNome,
      dose: "d",
    });
    render(<Pai readOnly selected={[chip("A", "  Xq  "), chip("B", "   ")]} />);
    expect(screen.getByText("ob · Fabricante: Xq · Dose: d")).toBeTruthy();
    expect(screen.getByText("ob · Dose: d")).toBeTruthy();
  });
});
