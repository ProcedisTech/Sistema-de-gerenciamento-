// Coroa do Dono na ficha (V2): fica dentro do avatar (ficha-avatar), nao dentro do nome (ficha-nome).
import { StrictMode } from "react";
import { render, screen, within } from "@testing-library/react";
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
  it("Dono: coroa dentro do avatar e fora do nome (h2)", () => {
    montar(true);
    const coroa = screen.getAllByTestId("ficha-coroa");
    expect(coroa).toHaveLength(1);
    expect(
      within(screen.getByTestId("ficha-avatar")).getByTestId("ficha-coroa"),
    ).toBe(coroa[0]);
    const nome = screen.getByRole("heading", { level: 2, name: "Bruno Silva" });
    expect(nome).toBe(screen.getByTestId("ficha-nome"));
    expect(within(nome).queryByTestId("ficha-coroa")).toBeNull();
  });
  it("nao Dono: sem coroa", () => {
    montar(false);
    expect(screen.queryByTestId("ficha-coroa")).toBeNull();
  });
});
