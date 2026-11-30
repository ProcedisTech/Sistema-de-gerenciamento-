import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { Sidebar } from "./Sidebar.jsx";

const media = vi.hoisted(() => ({ mode: "desktop" }));
const papel = vi.hoisted(() => ({ v: {} }));

vi.mock("../../hooks/usePapel", async (orig) => ({
  ...(await orig()),
  usePapel: () => papel.v,
}));
vi.mock("../../hooks/useMediaQuery", () => ({
  useMediaQuery: (query) => {
    if (media.mode === "mobile") return false;
    return media.mode === "desktop"
      ? query === "(min-width: 1024px)"
      : query === "(min-width: 768px) and (max-width: 1023px)";
  },
}));

const CHAVE = "procedi.sidebar.desktopCollapsed";
const TUDO = {
  canSeeConfig: true,
  canSeeConfigEquipe: true,
  canSeeConfigAuditoria: true,
};
const ITENS = [
  ["Pacientes", "pacientes"],
  ["Agenda", "agenda"],
  ["Gestão de Equipe", "gestao-equipe"],
  ["Auditoria", "auditoria"],
  ["Configurações", "configuracoes"],
];
const montar = (extra = {}) => {
  const props = {
    activeView: "pacientes",
    irParaTela: vi.fn(),
    handleLogout: vi.fn(),
    authUser: { id: "1", email: "maria@x.com" },
    clinicaNome: "Clínica Teste",
    perfilNomeCompleto: "Maria Souza",
    perfilApelido: "",
    onOpenPerfilSettings: vi.fn(),
    ...extra,
  };
  render(<Sidebar {...props} />);
  return props;
};
const navBotoes = () =>
  within(screen.getByRole("navigation")).getAllByRole("button");
const temPonto = (el) =>
  el.querySelector('span[aria-hidden="true"].bg-red-500') !== null;

beforeEach(() => {
  papel.v = TUDO;
  media.mode = "desktop";
  localStorage.setItem(CHAVE, "0");
});
afterEach(() => {
  localStorage.removeItem(CHAVE);
  media.mode = "desktop";
});

describe.each([
  ["menu antigo", false],
  ["menu novo", true],
])("Sidebar rede, desktop expandida, %s", (_n, novo) => {
  it("lista os itens do papel, na ordem, com o texto do rotulo", async () => {
    montar({ identidadeNoHeader: novo });
    await screen.findByRole("button", { name: "Pacientes" });
    const textos = navBotoes().map((b) => b.textContent);
    const itens = textos.filter((t) => ITENS.some(([n]) => n === t));
    expect(itens).toEqual(ITENS.map(([n]) => n));
  });

  it.each(ITENS)("item %s chama irParaTela(%s)", async (nome, view) => {
    const p = montar({ identidadeNoHeader: novo });
    fireEvent.click(await screen.findByRole("button", { name: nome }));
    expect(p.irParaTela).toHaveBeenCalledTimes(1);
    expect(p.irParaTela).toHaveBeenCalledWith(view);
    expect(p.handleLogout).not.toHaveBeenCalled();
  });

  it("o item ativo tem a faixa verde e os outros a faixa transparente", async () => {
    montar({ identidadeNoHeader: novo, activeView: "agenda" });
    const ativo = await screen.findByRole("button", { name: "Agenda" });
    expect(ativo).toHaveClass("border-l-app-accent", "bg-emerald-50");
    const outro = screen.getByRole("button", { name: "Pacientes" });
    expect(outro).toHaveClass("border-l-transparent", "bg-white");
    expect(outro).not.toHaveClass("bg-emerald-50");
  });

  it("cada item tem title igual ao rotulo", async () => {
    montar({ identidadeNoHeader: novo });
    for (const [nome] of ITENS)
      expect(await screen.findByRole("button", { name: nome })).toHaveAttribute(
        "title",
        nome,
      );
  });

  it("sem canSeeConfig some Configuracoes", async () => {
    papel.v = { ...TUDO, canSeeConfig: false };
    montar({ identidadeNoHeader: novo });
    await screen.findByRole("button", { name: "Auditoria" });
    expect(screen.queryByRole("button", { name: "Configurações" })).toBeNull();
  });

  it("sem equipe nem auditoria somem os dois itens de gestao", async () => {
    papel.v = {
      ...TUDO,
      canSeeConfigEquipe: false,
      canSeeConfigAuditoria: false,
    };
    montar({ identidadeNoHeader: novo });
    await screen.findByRole("button", { name: "Pacientes" });
    expect(
      screen.queryByRole("button", { name: "Gestão de Equipe" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Auditoria" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Configurações" }),
    ).toBeInTheDocument();
  });

  it("Sair do Sistema chama handleLogout uma vez", async () => {
    const p = montar({ identidadeNoHeader: novo });
    fireEvent.click(await screen.findByText("Sair do Sistema"));
    expect(p.handleLogout).toHaveBeenCalledTimes(1);
    expect(p.irParaTela).not.toHaveBeenCalled();
  });
});

describe("Sidebar rede, desktop expandida, menu antigo: pendencias e recolher", () => {
  it("pendencias nao mudam o nome nem mostram ponto no menu antigo expandido", async () => {
    montar({ identidadeNoHeader: false, pendenciasEquipe: 4 });
    const b = await screen.findByRole("button", { name: "Gestão de Equipe" });
    expect(b).not.toHaveAttribute("aria-label");
    expect(temPonto(b)).toBe(false);
  });

  it("o botao Recolher grava 1 e passa para o trilho", async () => {
    montar({ identidadeNoHeader: false });
    fireEvent.click(
      await screen.findByRole("button", { name: "Recolher menu" }),
    );
    expect(localStorage.getItem(CHAVE)).toBe("1");
    expect(
      screen.getByRole("button", { name: "Expandir menu" }),
    ).toBeInTheDocument();
  });
});

describe("Sidebar rede, menu novo: grupos e pendencias", () => {
  it("Sistema e um grupo proprio; sem canSeeConfig o grupo some", async () => {
    montar({ identidadeNoHeader: true });
    expect(
      await screen.findByRole("button", { name: "Sistema" }),
    ).toHaveAttribute("aria-expanded", "true");
    cleanup();
    papel.v = { ...TUDO, canSeeConfig: false };
    montar({ identidadeNoHeader: true });
    await screen.findByRole("button", { name: "Dia a dia" });
    expect(screen.queryByRole("button", { name: "Sistema" })).toBeNull();
  });

  it("pendencias: nome com contagem, singular e plural, e ponto so no item de equipe", async () => {
    const { unmount } = render(
      <Sidebar
        activeView="pacientes"
        irParaTela={vi.fn()}
        handleLogout={vi.fn()}
        identidadeNoHeader
        pendenciasEquipe={1}
      />,
    );
    const um = await screen.findByRole("button", {
      name: /^Gest\S*o de Equipe \S 1 pend\S*ncia$/,
    });
    expect(temPonto(um)).toBe(true);
    expect(temPonto(screen.getByRole("button", { name: "Agenda" }))).toBe(
      false,
    );
    unmount();
    render(
      <Sidebar
        activeView="pacientes"
        irParaTela={vi.fn()}
        handleLogout={vi.fn()}
        identidadeNoHeader
        pendenciasEquipe={5}
      />,
    );
    expect(
      await screen.findByRole("button", {
        name: /^Gest\S*o de Equipe \S 5 pend\S*ncias$/,
      }),
    ).toBeInTheDocument();
  });

  it("o cabecalho do grupo tem a seta girada quando fechado", async () => {
    montar({ identidadeNoHeader: true });
    const g = await screen.findByRole("button", { name: "Dia a dia" });
    expect(g.querySelector("svg")).not.toHaveClass("-rotate-90");
    fireEvent.click(g);
    expect(g.querySelector("svg")).toHaveClass("-rotate-90");
  });
});

describe.each([
  ["menu antigo", false],
  ["menu novo", true],
])("Sidebar rede, trilho recolhido, %s", (_n, novo) => {
  beforeEach(() => {
    localStorage.setItem(CHAVE, "1");
  });

  it.each(ITENS)(
    "botao %s chama irParaTela(%s) e nao mostra texto",
    async (nome, view) => {
      const p = montar({ identidadeNoHeader: novo });
      const b = await screen.findByRole("button", { name: nome });
      expect(b).toHaveAttribute("title", nome);
      expect(within(b).queryByText(nome)).toBeNull();
      fireEvent.click(b);
      expect(p.irParaTela).toHaveBeenCalledWith(view);
    },
  );

  it("o item ativo fica verde e os outros nao", async () => {
    montar({ identidadeNoHeader: novo, activeView: "auditoria" });
    expect(
      await screen.findByRole("button", { name: "Auditoria" }),
    ).toHaveClass("bg-emerald-50", "ring-1");
    expect(screen.getByRole("button", { name: "Agenda" })).not.toHaveClass(
      "bg-emerald-50",
    );
  });

  it("Sair do Sistema (title) chama handleLogout", async () => {
    const p = montar({ identidadeNoHeader: novo });
    fireEvent.click(await screen.findByTitle("Sair do Sistema"));
    expect(p.handleLogout).toHaveBeenCalledTimes(1);
  });

  it("sem permissao de equipe o trilho nao tem o botao de equipe", async () => {
    papel.v = { ...TUDO, canSeeConfigEquipe: false };
    montar({ identidadeNoHeader: novo });
    await screen.findByRole("button", { name: "Agenda" });
    expect(screen.queryByTitle("Gestão de Equipe")).toBeNull();
  });
});

describe("Sidebar rede, trilho: pendencias e avatar", () => {
  beforeEach(() => {
    localStorage.setItem(CHAVE, "1");
  });

  it("menu novo: pendencias dao nome e ponto ao botao de equipe", async () => {
    montar({ identidadeNoHeader: true, pendenciasEquipe: 2 });
    const b = await screen.findByRole("button", {
      name: /^Gest\S*o de Equipe \S 2 pend\S*ncias$/,
    });
    expect(temPonto(b)).toBe(true);
    expect(b).toHaveAttribute("title", "Gestão de Equipe");
  });

  it("menu antigo: pendencias nao mudam o nome nem mostram ponto", async () => {
    montar({ identidadeNoHeader: false, pendenciasEquipe: 2 });
    const b = await screen.findByTitle("Gestão de Equipe");
    expect(b).not.toHaveAttribute("aria-label");
    expect(temPonto(b)).toBe(false);
  });

  it("menu antigo com canSeeConfig: avatar e botao e abre o perfil", async () => {
    const p = montar({ identidadeNoHeader: false });
    const av = await screen.findByTestId("sidebar-rail-avatar");
    const b = within(av).getByRole("button", {
      name: "Abrir perfil do profissional",
    });
    fireEvent.click(b);
    expect(p.onOpenPerfilSettings).toHaveBeenCalledTimes(1);
  });

  it("menu antigo sem canSeeConfig e sem onOpenPerfilSettings: avatar sem botao, so o titulo com o nome", async () => {
    papel.v = { ...TUDO, canSeeConfig: false };
    montar({ identidadeNoHeader: false, onOpenPerfilSettings: undefined });
    const av = await screen.findByTestId("sidebar-rail-avatar");
    expect(within(av).queryByRole("button")).toBeNull();
    expect(av.querySelector("[title]")).toHaveAttribute("title", "Maria Souza");
  });

  it.each([
    [false, true],
    [true, false],
  ])(
    "menu antigo com canSeeConfig=%s e handler=%s: avatar continua botao",
    async (cfg, comHandler) => {
      papel.v = { ...TUDO, canSeeConfig: cfg };
      montar({
        identidadeNoHeader: false,
        onOpenPerfilSettings: comHandler ? vi.fn() : undefined,
      });
      const av = await screen.findByTestId("sidebar-rail-avatar");
      expect(
        within(av).getByRole("button", {
          name: "Abrir perfil do profissional",
        }),
      ).toBeInTheDocument();
    },
  );

  it("menu novo: nao ha avatar no trilho", async () => {
    montar({ identidadeNoHeader: true });
    await screen.findByRole("button", { name: "Agenda" });
    expect(screen.queryByTestId("sidebar-rail-avatar")).toBeNull();
  });
});

describe.each([
  ["menu antigo", false],
  ["menu novo", true],
])("Sidebar rede, tablet expandido, %s", (_n, novo) => {
  beforeEach(() => {
    media.mode = "tablet";
  });

  const expandir = () =>
    fireEvent.click(
      screen.getByRole("button", {
        name: novo ? "Abrir menu" : "Expandir menu",
      }),
    );

  it.each(ITENS)("item %s chama irParaTela(%s)", (nome, view) => {
    const p = montar({ identidadeNoHeader: novo });
    expandir();
    fireEvent.click(screen.getByRole("button", { name: nome }));
    expect(p.irParaTela).toHaveBeenCalledWith(view);
  });

  it("pendencias dao nome ao item de equipe (e ponto so no menu novo)", () => {
    montar({ identidadeNoHeader: novo, pendenciasEquipe: 2 });
    expandir();
    const b = screen.getByRole("button", {
      name: /^Gest\S*o de Equipe \S 2 pend\S*ncias$/,
    });
    expect(temPonto(b)).toBe(novo);
  });

  it("item ativo marcado e Sair do Sistema chama handleLogout", () => {
    const p = montar({ identidadeNoHeader: novo, activeView: "agenda" });
    expandir();
    expect(screen.getByRole("button", { name: "Agenda" })).toHaveClass(
      "border-l-app-accent",
    );
    fireEvent.click(screen.getByText("Sair do Sistema"));
    expect(p.handleLogout).toHaveBeenCalledTimes(1);
  });

  it("clicar no fundo escuro recolhe o painel", () => {
    montar({ identidadeNoHeader: novo });
    expect(document.querySelector(".z-\\[90\\]")).toBeNull();
    expandir();
    const fundo = document.querySelector(".z-\\[90\\]");
    expect(fundo).not.toBeNull();
    fireEvent.click(fundo);
    expect(document.querySelector(".z-\\[90\\]")).toBeNull();
    expect(screen.queryByText("Sair do Sistema")).toBeNull();
  });
});

describe("Sidebar rede: desktop menu antigo recolhe e expande", () => {
  it("Expandir menu no trilho grava 0 e volta o texto", async () => {
    localStorage.setItem(CHAVE, "1");
    montar({ identidadeNoHeader: false });
    fireEvent.click(
      await screen.findByRole("button", { name: "Expandir menu" }),
    );
    expect(localStorage.getItem(CHAVE)).toBe("0");
    expect(screen.getByText("Sair do Sistema")).toBeInTheDocument();
  });

  it("mobile: nenhum botao de navegacao e --sidebar-w 0px", () => {
    media.mode = "mobile";
    montar({ identidadeNoHeader: false });
    expect(document.documentElement.style.getPropertyValue("--sidebar-w")).toBe(
      "0px",
    );
    expect(screen.queryByText("Sair do Sistema")).toBeNull();
  });
});
