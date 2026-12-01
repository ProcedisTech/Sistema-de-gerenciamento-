import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { BancoProcedimentosPanel } from "./BancoProcedimentosPanel.jsx";

/**
 * Rede (caixa-preta) do BancoProcedimentosPanel: roda o original e grava o que ele faz.
 * Os dois hooks viram dublês; Switch e esqueleto são os reais.
 */
const banco = vi.hoisted(() => ({
  loading: false,
  error: "",
  catalogo: [],
  vinculos: [],
  vincular: null,
  desvincular: null,
  chamadas: [],
}));
const papel = vi.hoisted(() => ({ isAdmin: true }));

vi.mock("../../hooks/useBancoProcedimentos.js", () => ({
  useBancoProcedimentos: (...args) => {
    banco.chamadas.push(args);
    return banco;
  },
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ isAdmin: papel.isAdmin }),
}));

const PH = "Buscar procedimentos por nome ou descrição...";
const ITENS = [
  {
    id: "botox",
    nome: "Botox",
    tipoCodigo: "estetico_facial",
    tipoNome: "Facial",
    descricao: "Toxina botulínica",
  },
  {
    id: "labio",
    nome: "Preenchimento labial",
    tipoCodigo: "estetico_facial",
    tipoNome: "Facial",
    descricao: "Ácido hialurônico",
  },
  {
    id: "crio",
    nome: "Criolipólise",
    tipoCodigo: "estetico_corporal",
    tipoNome: "Corporal",
    descricao: "Gordura localizada",
  },
  {
    id: "soro",
    nome: "Soroterapia",
    tipoCodigo: "outro_tipo",
    tipoNome: null,
    descricao: "",
  },
];

function montar(strict = false) {
  const el = <BancoProcedimentosPanel />;
  return render(strict ? <React.StrictMode>{el}</React.StrictMode> : el);
}
const busca = () => screen.getByPlaceholderText(PH);
const nomes = () =>
  screen.queryAllByRole("switch").map((s) => s.getAttribute("aria-label"));

beforeEach(() => {
  papel.isAdmin = true;
  banco.loading = false;
  banco.error = "";
  banco.catalogo = ITENS;
  banco.vinculos = [
    { id: "v-botox", catalogoProcedimentoId: "botox" },
    { id: "v-crio", catalogoProcedimentoId: "crio" },
  ];
  banco.vincular = vi.fn(async () => {});
  banco.desvincular = vi.fn(async () => {});
  banco.chamadas.length = 0;
});

describe("BancoProcedimentosPanel · casca e permissão", () => {
  it("chama o hook sem argumentos e desenha busca, filtros e cabeçalhos da tabela", () => {
    const { container } = montar(true);
    expect(banco.chamadas.every((a) => a.length === 0)).toBe(true);
    expect(busca()).toHaveAttribute("type", "search");
    expect(busca()).not.toHaveAttribute("aria-label");
    expect(busca()).toHaveValue("");
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    const filtros = screen
      .getAllByRole("button")
      .map((b) => [
        b.textContent,
        b.getAttribute("type"),
        b.hasAttribute("aria-pressed"),
      ]);
    expect(filtros).toEqual([
      ["Todos", "button", false],
      ["Facial", "button", false],
      ["Corporal", "button", false],
      ["Só ativos", "button", false],
    ]);
    expect(
      screen.getAllByRole("columnheader").map((c) => c.textContent),
    ).toEqual(["Procedimento", "Categoria", "Status na Clínica"]);
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("sem admin: aviso com role status e chaves desabilitadas (tabela e cartões)", () => {
    papel.isAdmin = false;
    montar();
    expect(screen.getByRole("status")).toHaveTextContent(
      "Você não tem permissão para editar o banco de procedimentos. Entre em contato com um administrador.",
    );
    const chaves = screen.getAllByRole("switch");
    expect(chaves).toHaveLength(ITENS.length * 2);
    chaves.forEach((c) => expect(c).toBeDisabled());
    fireEvent.click(chaves[0]);
    expect(banco.vincular).not.toHaveBeenCalled();
    expect(banco.desvincular).not.toHaveBeenCalled();
  });

  it("com admin as chaves ficam habilitadas e sem aviso", () => {
    montar();
    screen.getAllByRole("switch").forEach((c) => expect(c).toBeEnabled());
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("BancoProcedimentosPanel · erro e carregando", () => {
  it("erro sem carregar: só o alerta com a mensagem", () => {
    banco.error = "Falha ao listar procedimentos";
    const { container } = montar();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Falha ao listar procedimentos",
    );
    expect(screen.queryByPlaceholderText(PH)).toBeNull();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(container.textContent).toBe("Falha ao listar procedimentos");
  });

  it("erro com carregando: o alerta não aparece e o painel segue", () => {
    banco.error = "Falha";
    banco.loading = true;
    montar();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(busca()).toBeInTheDocument();
  });

  it('carregando: esqueleto no lugar da lista, contador vira barra, sem "Nenhum procedimento"', () => {
    banco.loading = true;
    const { container } = montar(true);
    expect(container.querySelector("p span.animate-pulse")).not.toBeNull();
    expect(container.textContent).not.toMatch(/de \d+ ativos/);
    expect(screen.queryByText("Nenhum procedimento encontrado.")).toBeNull();
    expect(screen.queryAllByRole("switch")).toHaveLength(0);
    expect(screen.queryByRole("table")).toBeNull();
    expect(container.querySelectorAll(".animate-pulse").length).toBeGreaterThan(
      1,
    );
  });

  it("carregando com catálogo vazio: não mostra o vazio", () => {
    banco.loading = true;
    banco.catalogo = [];
    montar();
    expect(screen.queryByText("Nenhum procedimento encontrado.")).toBeNull();
  });
});

describe("BancoProcedimentosPanel · lista e contador", () => {
  it("cada item aparece na tabela e nos cartões; contador usa vínculos e catálogo", () => {
    const { container } = montar();
    expect(screen.getAllByText("Botox")).toHaveLength(2);
    expect(screen.getAllByText("Toxina botulínica")).toHaveLength(2);
    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getAllByRole("row")).toHaveLength(1 + ITENS.length);
    expect(container.querySelector("p span").textContent).toBe("2");
    expect(container.textContent).toContain("2 de 4 ativos");
  });

  it('descrição vazia vira "Sem descrição." (tabela e cartão)', () => {
    montar();
    expect(screen.getAllByText("Sem descrição.")).toHaveLength(2);
  });

  it("categoria: tipoNome, senão tipoCodigo, e cor por tipo", () => {
    montar();
    const facial = screen
      .getAllByText("Facial")
      .filter((e) => e.tagName === "SPAN");
    expect(facial.length).toBe(4);
    expect(facial[0].className).toContain("bg-violet-100");
    const corporal = screen
      .getAllByText("Corporal")
      .filter((e) => e.tagName === "SPAN");
    expect(corporal[0].className).toContain("bg-blue-100");
    const outro = screen.getAllByText("outro_tipo");
    expect(outro).toHaveLength(2);
    expect(outro[0].className).toContain("bg-slate-100");
  });

  it('sem tipoNome e sem tipoCodigo: "Procedimento"', () => {
    banco.catalogo = [{ id: "x", nome: "Sem tipo", descricao: "d" }];
    banco.vinculos = [];
    montar();
    expect(
      screen.getAllByText("Procedimento", { selector: "span" }),
    ).toHaveLength(2);
  });

  it('rótulo da chave: "Oferece: nome" e "Não oferece: nome", com aria-checked', () => {
    montar();
    expect(nomes()).toContain("Oferece: Botox");
    expect(nomes()).toContain("Não oferece: Preenchimento labial");
    const on = screen.getAllByRole("switch", { name: "Oferece: Botox" })[0];
    expect(on).toHaveAttribute("aria-checked", "true");
    expect(within(on.parentElement).getByText("Oferece").className).toContain(
      "text-[#00a88e]",
    );
    const off = screen.getAllByRole("switch", {
      name: "Não oferece: Soroterapia",
    })[0];
    expect(off).toHaveAttribute("aria-checked", "false");
    expect(
      within(off.parentElement).getByText("Não oferece").className,
    ).toContain("text-[#64748b]");
  });

  it("vínculo sem catalogoProcedimentoId é ignorado na chave, mas conta no total", () => {
    banco.vinculos = [
      { id: "v-x" },
      { id: "v-botox", catalogoProcedimentoId: "botox" },
    ];
    const { container } = montar();
    expect(
      screen.queryAllByRole("switch", { name: /^Oferece: / }),
    ).toHaveLength(2);
    expect(container.textContent).toContain("2 de 4 ativos");
  });
});

describe("BancoProcedimentosPanel · busca e filtros", () => {
  it("busca por nome, sem diferenciar caixa e com espaços nas pontas", () => {
    montar();
    fireEvent.change(busca(), { target: { value: "  BOTOX " } });
    expect(busca()).toHaveValue("  BOTOX ");
    expect(screen.getAllByText("Botox")).toHaveLength(2);
    expect(screen.queryByText("Criolipólise")).toBeNull();
  });

  it("busca por descrição, e descrição ausente não quebra", () => {
    montar();
    fireEvent.change(busca(), { target: { value: "hialur" } });
    expect(screen.getAllByText("Preenchimento labial")).toHaveLength(2);
    expect(screen.queryByText("Botox")).toBeNull();
  });

  it("busca sem resultado: frase de vazio e contador intacto", () => {
    const { container } = montar();
    fireEvent.change(busca(), { target: { value: "zzzz" } });
    expect(
      screen.getByText("Nenhum procedimento encontrado."),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
    expect(container.textContent).toContain("2 de 4 ativos");
  });

  it('catálogo vazio: frase de vazio e "0 de 0 ativos"', () => {
    banco.catalogo = [];
    banco.vinculos = [];
    const { container } = montar();
    expect(
      screen.getByText("Nenhum procedimento encontrado."),
    ).toBeInTheDocument();
    expect(container.textContent).toContain("0 de 0 ativos");
  });

  it("filtros Facial, Corporal, Só ativos e Todos; o selecionado muda de cor", () => {
    montar();
    const btn = (n) => screen.getByRole("button", { name: n });
    expect(btn("Todos").className).toContain("bg-[#00a88e]");
    fireEvent.click(btn("Facial"));
    expect(nomes().filter((n) => /Botox|Preenchimento/.test(n))).toHaveLength(
      4,
    );
    expect(screen.queryByText("Criolipólise")).toBeNull();
    expect(btn("Facial").className).toContain("bg-[#00a88e]");
    expect(btn("Todos").className).not.toContain("bg-[#00a88e]");
    fireEvent.click(btn("Corporal"));
    expect(screen.getAllByText("Criolipólise")).toHaveLength(2);
    expect(screen.queryByText("Botox")).toBeNull();
    fireEvent.click(btn("Só ativos"));
    expect(screen.getAllByText("Botox")).toHaveLength(2);
    expect(screen.getAllByText("Criolipólise")).toHaveLength(2);
    expect(screen.queryByText("Preenchimento labial")).toBeNull();
    expect(screen.queryByText("Soroterapia")).toBeNull();
    fireEvent.click(btn("Todos"));
    expect(screen.getAllByText("Soroterapia")).toHaveLength(2);
  });

  it("busca e filtro juntos", () => {
    montar();
    fireEvent.click(screen.getByRole("button", { name: "Facial" }));
    fireEvent.change(busca(), { target: { value: "labial" } });
    expect(screen.getAllByText("Preenchimento labial")).toHaveLength(2);
    expect(screen.queryByText("Botox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Só ativos" }));
    expect(
      screen.getByText("Nenhum procedimento encontrado."),
    ).toBeInTheDocument();
  });

  it("o filtro Só ativos acompanha os vínculos que mudam", () => {
    const { rerender } = montar();
    fireEvent.click(screen.getByRole("button", { name: "Só ativos" }));
    expect(screen.queryByText("Soroterapia")).toBeNull();
    banco.vinculos = [
      ...banco.vinculos,
      { id: "v-soro", catalogoProcedimentoId: "soro" },
    ];
    rerender(<BancoProcedimentosPanel />);
    expect(screen.getAllByText("Soroterapia")).toHaveLength(2);
  });
});

describe("BancoProcedimentosPanel · ligar e desligar", () => {
  it("ligado: desvincula pelo id do vínculo; desligado: vincula pelo id do catálogo", async () => {
    montar();
    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("switch", { name: "Oferece: Botox" })[0],
      );
    });
    expect(banco.desvincular.mock.calls).toEqual([["v-botox"]]);
    expect(banco.vincular).not.toHaveBeenCalled();
    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("switch", { name: "Não oferece: Soroterapia" })[1],
      );
    });
    expect(banco.vincular.mock.calls).toEqual([["soro"]]);
    expect(banco.desvincular).toHaveBeenCalledTimes(1);
  });

  it("enquanto a chamada não volta o item fica em carregamento; ao voltar, normal de novo", async () => {
    let solta;
    banco.vincular = vi.fn(
      () =>
        new Promise((res) => {
          solta = res;
        }),
    );
    montar();
    const alvo = () =>
      screen.getAllByRole("switch", { name: "Não oferece: Soroterapia" })[0];
    const antes = Array.from(alvo().attributes)
      .map((a) => a.name)
      .sort();
    await act(async () => {
      fireEvent.click(alvo());
    });
    const durante = Array.from(alvo().attributes)
      .map((a) => a.name)
      .sort();
    expect(durante.filter((n) => !antes.includes(n))).toMatchInlineSnapshot(`
      [
        "aria-busy",
        "disabled",
      ]
    `);
    expect(
      screen.getAllByRole("switch", {
        name: "Não oferece: Preenchimento labial",
      })[0],
    ).toBeEnabled();
    await act(async () => {
      solta();
    });
    expect(
      Array.from(alvo().attributes)
        .map((a) => a.name)
        .sort(),
    ).toEqual(antes);
  });

  it("o carregamento é por item: o mesmo item nos dois leiautes, os outros não", async () => {
    let solta;
    banco.desvincular = vi.fn(
      () =>
        new Promise((res) => {
          solta = res;
        }),
    );
    montar();
    await act(async () => {
      fireEvent.click(
        screen.getAllByRole("switch", { name: "Oferece: Botox" })[0],
      );
    });
    const botox = screen.getAllByRole("switch", { name: "Oferece: Botox" });
    const attrs = (e) =>
      Array.from(e.attributes)
        .map((a) => a.name)
        .sort()
        .join(",");
    expect(attrs(botox[0])).toBe(attrs(botox[1]));
    const crio = screen.getAllByRole("switch", {
      name: "Oferece: Criolipólise",
    })[0];
    expect(attrs(crio)).not.toBe(attrs(botox[0]));
    await act(async () => {
      solta();
    });
    expect(
      attrs(screen.getAllByRole("switch", { name: "Oferece: Botox" })[0]),
    ).toBe(attrs(crio));
  });
});

describe("BancoProcedimentosPanel · identidade das linhas", () => {
  it("reordenar o catálogo move a mesma linha e o mesmo cartão, sem aviso de chave", () => {
    const erro = vi.spyOn(console, "error");
    const { rerender } = montar();
    const linha = () => screen.getAllByText("Botox")[0].closest("tr");
    const cartao = () => screen.getAllByText("Botox")[1].closest("div.rounded-xl");
    const antes = [linha(), cartao()];
    banco.catalogo = [...ITENS].reverse();
    rerender(<BancoProcedimentosPanel />);
    expect(linha()).toBe(antes[0]);
    expect(cartao()).toBe(antes[1]);
    expect(erro.mock.calls.filter((c) => /key/i.test(String(c[0])))).toEqual([]);
    erro.mockRestore();
  });
});
