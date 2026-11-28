import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlanoItemEditModal } from "./PlanoItemEditModal.jsx";

describe("rede · edição do item do plano", () => {
  it("fechado não desenha", () => {
    const { container } = render(
      <PlanoItemEditModal
        open={false}
        item={null}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("aberto usa o cartão fechado", () => {
    const { container } = render(
      <PlanoItemEditModal
        open
        item={{ id: "i1", nome: "Toxina" }}
        catalogoOptions={[]}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />,
    );
    const cartao = container.querySelector(".max-w-md.rounded-2xl.shadow-xl");
    expect(cartao).toBeTruthy();
    expect(cartao.className).toContain("border-app-border");
    expect(cartao.className).toContain("bg-white");
    expect(cartao.className).toContain("p-6");
  });
});
