import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { CatalogoChipSection } from "./CatalogoChipSection.jsx";

describe("rede · seção de chips", () => {
  it("o painel expandido usa o rodapé branco fechado", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <CatalogoChipSection
        titulo="Alimentar"
        selected={[{ id: "1", nome: "Camarao", observacao: "" }]}
        onAdd={() => {}}
        onRemove={() => {}}
        onUpdateObservacao={() => {}}
        searchFn={async () => []}
      />,
    );
    await user.click(screen.getByTitle("Editar observação"));
    const html = container.innerHTML;
    expect(html).toContain("border-t");
    expect(html).toContain("border-slate-200");
    expect(html).toContain("bg-white");
    expect(html).toContain("px-2.5");
    expect(html).toContain("pb-2.5");
    expect(html).toContain("pt-2");
  });
});
