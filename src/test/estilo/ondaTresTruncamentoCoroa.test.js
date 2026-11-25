// Contrato de estilo da Onda 3 (E1, V1, V2): a garantia vive nas classes Tailwind do elemento renderizado.
// O jsdom não aplica CSS, então o teste lê as classes exatas, escritas à mão (antes lia gestaoEquipe.css e equipePessoa.css).
import React from "react";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { propsListaEquipe, pessoaComPerfil } from "./propsListaEquipe";

vi.mock("../../components/configuracoes/BarraPerfis", () => ({
  BarraPerfis: ({ children }) => children,
}));
// a ficha importa o cliente HTTP, que importa o Supabase: aqui ele é só um objeto vazio (nunca é chamado)
vi.mock("../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));

import { ListaEquipe } from "../../components/configuracoes/ListaEquipe";
import EquipePessoaCabecalho from "../../components/configuracoes/EquipePessoaCabecalho";

afterEach(cleanup);

const classes = (el) => [...el.classList];
const linha = () => {
  render(React.createElement(ListaEquipe, propsListaEquipe()));
  return screen.getByTestId("linha-pessoa");
};
// `truncate` do Tailwind = overflow:hidden + text-overflow:ellipsis + white-space:nowrap
const cortaComReticencias = (el) => {
  const c = classes(el);
  return (
    c.includes("truncate") ||
    ["overflow-hidden", "text-ellipsis", "whitespace-nowrap"].every((k) =>
      c.includes(k),
    )
  );
};

describe("truncamento com reticências", () => {
  it("E1: a pílula do perfil na linha corta com reticências", () => {
    const pilula = within(
      within(linha()).getByTestId("coluna-perfil"),
    ).getByText("Profissional Clínico");
    expect(pilula.tagName).toBe("SPAN"); // sinal positivo: é a pílula
    expect(cortaComReticencias(pilula)).toBe(true);
  });
  it("V1: o nome da pessoa corta com reticências numa linha, dentro de coluna que pode encolher", () => {
    const nome = within(linha()).getByText(pessoaComPerfil.nomeCompleto);
    expect(nome.tagName).toBe("B"); // sinal positivo: é o nome em negrito
    expect(cortaComReticencias(nome)).toBe(true);
    // o corte só funciona se a coluna do nome pode encolher (min-w-0 no pai flex)
    expect(classes(nome.parentElement.parentElement)).toContain("min-w-0");
    expect(classes(nome.parentElement)).toContain("min-w-0");
  });
});

describe("V2: avatar da ficha deixa a coroa aparecer", () => {
  const montarFicha = (owner) =>
    render(
      React.createElement(EquipePessoaCabecalho, {
        pessoa: {
          id: "p1",
          ativo: true,
          perfilAcessoId: "1",
          roleName: "Esteticista",
          fotoUrl: "foto.png",
        },
        nome: "Bruno Silva",
        first: "Bruno",
        owner,
        perfil: null,
        isSelf: false,
        fuso: "America/Sao_Paulo",
        hideBreadcrumb: true,
        onBack: vi.fn(),
        entrada: () => "",
        verComoBtn: () => null,
        tab: "visao",
        irParaAba: vi.fn(),
        today: [],
        upcoming: [],
        monthDone: 0,
      }),
    );
  it("o avatar não corta (sem overflow) e continua redondo", () => {
    montarFicha(true);
    const av = screen.getByTestId("ficha-avatar");
    expect(classes(av).some((c) => /(^|:)overflow-/.test(c))).toBe(false);
    expect(classes(av)).toContain("rounded-[50%]");
    // a coroa está dentro do avatar, fora de qualquer elemento que corte
    expect(within(av).getByTestId("ficha-coroa")).toBeInTheDocument();
  });
  it("a foto do avatar é arredondada", () => {
    montarFicha(false);
    const foto = screen.getByTestId("ficha-avatar").querySelector("img"); // alt vazio: sem papel img
    expect(foto).not.toBeNull(); // sinal positivo
    expect(classes(foto)).toContain("rounded-[50%]");
  });
});
