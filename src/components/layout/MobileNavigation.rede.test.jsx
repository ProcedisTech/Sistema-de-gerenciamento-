import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { MobileNavigation } from "./MobileNavigation.jsx";

const papel = vi.hoisted(() => ({ v: {} }));
vi.mock("../../hooks/usePapel", async (orig) => ({
  ...(await orig()),
  usePapel: () => papel.v,
}));

const TUDO = {
  canSeeConfig: true,
  canSeeConfigEquipe: true,
  canSeeConfigAuditoria: true,
};
const montar = (extra = {}) => {
  const props = {
    activeView: "pacientes",
    irParaTela: vi.fn(),
    onLogout: vi.fn(),
    ...extra,
  };
  render(<MobileNavigation {...props} />);
  return props;
};
const abrir = async () => {
  fireEvent.click(await screen.findByRole("button", { name: "Menu" }));
  return screen.findByRole("dialog");
};
const temPonto = (el) =>
  el.querySelector('span[aria-hidden="true"].bg-red-500') !== null;

describe("MobileNavigation rede: barra de baixo", () => {
  beforeEach(() => {
    papel.v = TUDO;
  });

  it.each([
    ["Pacientes", "pacientes"],
    ["Agenda", "agenda"],
    ["Equipe", "gestao-equipe"],
  ])("botao %s chama irParaTela(%s)", async (nome, view) => {
    const p = montar({ activeView: "outra" });
    fireEvent.click(await screen.findByRole("button", { name: nome }));
    expect(p.irParaTela).toHaveBeenCalledTimes(1);
    expect(p.irParaTela).toHaveBeenCalledWith(view);
  });

  it.each([
    ["pacientes", "Pacientes"],
    ["agenda", "Agenda"],
    ["gestao-equipe", "Equipe"],
  ])(
    "tela %s marca so o botao %s com aria-current=page",
    async (view, ativo) => {
      montar({ activeView: view });
      for (const n of ["Pacientes", "Agenda", "Equipe"]) {
        const b = await screen.findByRole("button", { name: n });
        if (n === ativo) expect(b).toHaveAttribute("aria-current", "page");
        else expect(b).not.toHaveAttribute("aria-current");
      }
      expect(screen.getByRole("button", { name: "Menu" })).not.toHaveAttribute(
        "aria-current",
      );
    },
  );

  it("botao ativo e inativo tem classes diferentes", async () => {
    montar({ activeView: "agenda" });
    expect(await screen.findByRole("button", { name: "Agenda" })).toHaveClass(
      "bg-app-nav-active",
    );
    expect(screen.getByRole("button", { name: "Pacientes" })).toHaveClass(
      "border-transparent",
    );
  });

  it("Menu tem aria-haspopup=dialog e aria-expanded acompanha a abertura", async () => {
    montar();
    const menu = await screen.findByRole("button", { name: "Menu" });
    expect(menu).toHaveAttribute("aria-haspopup", "dialog");
    expect(menu).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(menu);
    expect(menu).toHaveAttribute("aria-expanded", "true");
  });

  it("Equipe: pendencias mudam o nome e mostram o ponto; zero nao", async () => {
    const { unmount } = render(
      <MobileNavigation
        activeView="pacientes"
        irParaTela={vi.fn()}
        onLogout={vi.fn()}
        pendenciasEquipe={3}
      />,
    );
    const b = await screen.findByRole("button", {
      name: /^Equipe \S 3 pend\S*ncias$/,
    });
    expect(temPonto(b)).toBe(true);
    unmount();
    render(
      <MobileNavigation
        activeView="pacientes"
        irParaTela={vi.fn()}
        onLogout={vi.fn()}
        pendenciasEquipe={1}
      />,
    );
    expect(
      await screen.findByRole("button", { name: /^Equipe \S 1 pend\S*ncia$/ }),
    ).toBeInTheDocument();
  });

  it("Equipe sem pendencia: sem ponto e sem aria-label", async () => {
    montar();
    const b = await screen.findByRole("button", { name: "Equipe" });
    expect(temPonto(b)).toBe(false);
    expect(b).not.toHaveAttribute("aria-label");
  });

  it("sem nenhuma permissao so ficam Pacientes, Agenda e Menu", async () => {
    papel.v = {};
    montar();
    await screen.findByRole("button", { name: "Pacientes" });
    expect(screen.queryByRole("button", { name: "Equipe" })).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(3);
  });

  it("os botoes da barra sao type=button e nao enviam formulario", () => {
    const enviar = vi.fn((e) => e.preventDefault());
    render(
      <form onSubmit={enviar}>
        <MobileNavigation
          activeView="x"
          irParaTela={vi.fn()}
          onLogout={vi.fn()}
        />
      </form>,
    );
    const botoes = screen.getAllByRole("button");
    expect(botoes).toHaveLength(4);
    botoes.forEach((b) => {
      expect(b).toHaveAttribute("type", "button");
      fireEvent.click(b);
    });
    expect(enviar).not.toHaveBeenCalled();
  });
});

describe("MobileNavigation rede: painel do Menu", () => {
  beforeEach(() => {
    papel.v = TUDO;
  });

  it("o dialog se chama Menu e lista os cinco itens por grupo", async () => {
    montar();
    const d = await abrir();
    expect(d).toHaveAttribute("aria-label", "Menu");
    const nav = within(d).getByRole("navigation");
    const nomes = within(nav)
      .getAllByRole("button")
      .map((b) => b.textContent);
    expect(nomes).toEqual([
      "Pacientes",
      "Agenda",
      "Gestão de Equipe",
      "Auditoria",
      "Configurações",
    ]);
  });

  it.each([
    ["Pacientes", "pacientes"],
    ["Agenda", "agenda"],
    ["Gestão de Equipe", "gestao-equipe"],
    ["Auditoria", "auditoria"],
    ["Configurações", "configuracoes"],
  ])("item %s navega para %s e fecha o painel", async (nome, view) => {
    const p = montar();
    const d = await abrir();
    fireEvent.click(within(d).getByRole("button", { name: nome }));
    expect(p.irParaTela).toHaveBeenCalledTimes(1);
    expect(p.irParaTela).toHaveBeenCalledWith(view);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("o item da tela ativa tem aria-current=page e os outros nao", async () => {
    montar({ activeView: "auditoria" });
    const d = await abrir();
    expect(
      within(d).getByRole("button", { name: "Auditoria" }),
    ).toHaveAttribute("aria-current", "page");
    expect(within(d).getByRole("button", { name: "Auditoria" })).toHaveClass(
      "bg-app-nav-active",
    );
    expect(
      within(d).getByRole("button", { name: "Agenda" }),
    ).not.toHaveAttribute("aria-current");
    expect(within(d).getByRole("button", { name: "Agenda" })).not.toHaveClass(
      "bg-app-nav-active",
    );
  });

  it("sem canSeeConfig o grupo Sistema e Configuracoes somem", async () => {
    papel.v = { ...TUDO, canSeeConfig: false };
    montar();
    const d = await abrir();
    expect(within(d).queryByText("Sistema")).toBeNull();
    expect(
      within(d).queryByRole("button", { name: "Configurações" }),
    ).toBeNull();
    expect(
      within(d).getByRole("button", { name: "Auditoria" }),
    ).toBeInTheDocument();
  });

  it("so equipe (sem auditoria): Gestao fica com um item", async () => {
    papel.v = { ...TUDO, canSeeConfigAuditoria: false };
    montar();
    const d = await abrir();
    expect(
      within(d).getByRole("button", { name: "Gestão de Equipe" }),
    ).toBeInTheDocument();
    expect(within(d).queryByRole("button", { name: "Auditoria" })).toBeNull();
  });

  it("pendencias: so o item de equipe ganha nome e ponto", async () => {
    montar({ pendenciasEquipe: 2 });
    const d = await abrir();
    const eq = within(d).getByRole("button", {
      name: /^Gest\S*o de Equipe \S 2 pend\S*ncias$/,
    });
    expect(temPonto(eq)).toBe(true);
    const ag = within(d).getByRole("button", { name: "Agenda" });
    expect(ag).not.toHaveAttribute("aria-label");
    expect(temPonto(ag)).toBe(false);
  });

  it("sem pendencia o item de equipe nao tem ponto nem aria-label", async () => {
    montar();
    const d = await abrir();
    const eq = within(d).getByRole("button", { name: "Gestão de Equipe" });
    expect(eq).not.toHaveAttribute("aria-label");
    expect(temPonto(eq)).toBe(false);
  });

  it("Sair do Sistema fecha o painel e chama onLogout uma vez", async () => {
    const p = montar();
    const d = await abrir();
    fireEvent.click(within(d).getByRole("button", { name: "Sair do Sistema" }));
    expect(p.onLogout).toHaveBeenCalledTimes(1);
    expect(p.irParaTela).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("Fechar menu fecha sem navegar", async () => {
    const p = montar();
    await abrir();
    fireEvent.click(screen.getByRole("button", { name: "Fechar menu" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(p.irParaTela).not.toHaveBeenCalled();
    expect(p.onLogout).not.toHaveBeenCalled();
  });

  it("Shift+Tab no primeiro botao vai ao ultimo; Tab no meio nao e desviado", async () => {
    montar();
    const d = await abrir();
    const bs = d.querySelectorAll("button");
    await waitFor(() => expect(bs[0]).toHaveFocus());
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(bs[bs.length - 1]).toHaveFocus();
    bs[1].focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(bs[1]).toHaveFocus();
  });

  it("com o painel fechado, Escape nao faz nada", async () => {
    montar();
    const menu = await screen.findByRole("button", { name: "Menu" });
    fireEvent.keyDown(document, { key: "Escape" });
    expect(menu).not.toHaveFocus();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
