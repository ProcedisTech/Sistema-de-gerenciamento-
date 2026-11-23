import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { ResumoPerfilLateral } from "./ResumoPerfilLateral";

afterEach(cleanup);

const pessoa = (id, completo) => ({
  id,
  nome: completo.split(" ")[0],
  completo,
});

describe("ResumoPerfilLateral: avatares", () => {
  it("mostra até 6 avatares, com 2 iniciais do nome completo", () => {
    const membros = [
      pessoa(1, "Maria da Silva Souza"),
      pessoa(2, "Beatriz Lima"),
      ...[3, 4, 5, 6, 7, 8].map((i) => pessoa(i, `Pessoa${i} Teste`)),
    ];
    const { container } = render(
      <ResumoPerfilLateral membros={membros} modoNovo={false} />,
    );
    const avatares = [...container.querySelectorAll(".av")].map(
      (e) => e.textContent,
    );
    expect(avatares).toHaveLength(6);
    expect(avatares.slice(0, 2)).toEqual(["MD", "BL"]);
  });
  it("nome completo vazio cai no nome", () => {
    const { container } = render(
      <ResumoPerfilLateral
        membros={[{ id: 1, nome: "Ana", completo: "" }]}
        modoNovo={false}
      />,
    );
    expect(container.querySelector(".av").textContent).toBe("A");
  });
});
