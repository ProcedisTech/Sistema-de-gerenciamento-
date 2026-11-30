import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CatalogoChipSection } from "./CatalogoChipSection.jsx";

function montar(extra = {}) {
  const topo = vi.fn((item) => <em>topo-{item.id}</em>);
  const props = {
    titulo: "T",
    onAdd() {},
    onRemove() {},
    onUpdateObservacao() {},
    searchFn: async () => [],
    renderChipTop: topo,
    selected: [
      { id: "1", nome: "A" },
      { id: "2", nome: "B" },
    ],
    ...extra,
  };
  return { topo, ...render(<CatalogoChipSection {...props} />) };
}

it("renderChipTop aparece so no painel expandido, antes da observacao, com o item", () => {
  const { topo, container } = montar();
  expect(topo).not.toHaveBeenCalled();
  expect(screen.queryByText("topo-1")).toBeNull();
  fireEvent.click(screen.getAllByTitle("Editar observação")[0]);
  const painel = screen.getByText("topo-1").parentElement;
  expect(painel.firstElementChild.tagName).toBe("EM");
  expect(painel.children[1].tagName).toBe("LABEL");
  expect(screen.queryByText("topo-2")).toBeNull();
  expect(topo.mock.calls.every((c) => c.length === 1 && c[0].id === "1")).toBe(
    true,
  );
  expect(container.querySelectorAll("em")).toHaveLength(1);
});

it("somente leitura nao usa renderChipTop", () => {
  const { topo } = montar({ readOnly: true });
  expect(topo).not.toHaveBeenCalled();
});
