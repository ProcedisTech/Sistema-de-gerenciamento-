// Coroa do Dono na ficha (V2): fica dentro do avatar (.av), nao dentro do nome (h2.nm).
import { StrictMode } from "react";
import { render } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import EquipePessoaCabecalho from "./EquipePessoaCabecalho";

const montar = (dono) =>
  render(
    <StrictMode>
      <EquipePessoaCabecalho
        pessoa={{
          id: "p1",
          ativo: true,
          perfilAcessoId: "1",
          roleName: "Esteticista",
        }}
        nome="Bruno Silva"
        first="Bruno"
        owner={dono}
        perfil={null}
        isSelf={false}
        fuso="America/Sao_Paulo"
        hideBreadcrumb
        onBack={vi.fn()}
        entrada={() => ""}
        verComoBtn={() => null}
        tab="visao"
        irParaAba={vi.fn()}
        today={[]}
        upcoming={[]}
        monthDone={0}
      />
    </StrictMode>,
  );

describe("EquipePessoaCabecalho: coroa do Dono", () => {
  it("Dono: .crown dentro de .av e fora do h2.nm", () => {
    const { container } = montar(true);
    const coroa = container.querySelectorAll(".crown");
    expect(coroa).toHaveLength(1);
    expect(coroa[0].closest(".av")).not.toBeNull();
    expect(container.querySelector("h2.nm .crown")).toBeNull();
  });
  it("nao Dono: sem coroa", () => {
    const { container } = montar(false);
    expect(container.querySelector(".crown")).toBeNull();
  });
});
