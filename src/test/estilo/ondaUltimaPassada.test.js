// Onda 1 da ultima passada (refino Gestao de Equipe): index.css lido do arquivo real; os itens 3 e 6 provam a garantia
// nas classes Tailwind do elemento renderizado (o jsdom nao aplica CSS), com esperado escrito a mao.
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";
import React from "react";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { propsListaEquipe } from "./propsListaEquipe";

const RAIZ = globalThis.process.cwd(); // o vitest roda na raiz do repositorio; import.meta.url nao e file: no jsdom
const lerCss = (rel) =>
  postcss.parse(fs.readFileSync(path.resolve(RAIZ, rel), "utf8"));
const indexCss = lerCss("src/styles/index.css");

// Regras (em ordem de arquivo) cujo seletor, em lista, e exatamente `sel`; `media` = params do @media ancestral, `container` = params do @container ancestral (ou null).
function regras(root, sel) {
  const out = [];
  root.walkRules((r) => {
    const lista = r.selectors.map((s) => s.trim());
    if (!lista.includes(sel)) return;
    const cond = { media: null, container: null };
    for (let p = r.parent; p && p.type !== "root"; p = p.parent) {
      if (
        p.type === "atrule" &&
        (p.name === "media" || p.name === "container") &&
        cond[p.name] === null
      )
        cond[p.name] = p.params;
    }
    const d = {};
    r.walkDecls((x) => {
      d[x.prop] = x.value;
    });
    out.push({ ...cond, d });
  });
  return out;
}
// Cascata simples (mesma especificidade): a ultima declaracao de cada propriedade, so entre regras fora de @media e de @container.
const efetivo = (rs) =>
  rs
    .filter((r) => r.media === null && r.container === null)
    .reduce((acc, r) => ({ ...acc, ...r.d }), {});

describe("Item 1: marca do menu (index.css)", () => {
  it(".procedi-marca-nome: Cormorant, 35px, peso 600; .procedi-marca sem borda inferior propria", () => {
    const nome = efetivo(regras(indexCss, ".procedi-marca-nome"));
    expect(nome["font-size"]).toBe("35px");
    expect(nome["font-family"]).toContain("Cormorant Garamond");
    expect(nome["font-weight"]).toBe("600");
    const marca = regras(indexCss, ".procedi-marca");
    expect(marca).toHaveLength(1); // sinal positivo: a regra existe
    expect(marca[0].d.height).toBe("86px");
    expect(marca[0].d["border-bottom"]).toBeUndefined();
    expect(marca[0].d.border).toBeUndefined();
  });
});

describe("Item 2: barra inferior so abaixo de 768px (index.css)", () => {
  it("--bottom-nav-h: 0px so dentro de @media (min-width: 768px); fora dele continua a altura da barra", () => {
    const rs = regras(indexCss, ":root").filter(
      (r) => r.d["--bottom-nav-h"] !== undefined,
    );
    const zero = rs.filter((r) => r.d["--bottom-nav-h"] === "0px");
    expect(zero).toHaveLength(1);
    expect(zero[0].media).toBe("(min-width: 768px)");
    const base = rs.filter((r) => r.media === null);
    expect(base).toHaveLength(1);
    expect(base[0].d["--bottom-nav-h"]).toContain("4rem");
    expect(rs.some((r) => r.media && r.media.includes("1024"))).toBe(false);
  });
});

vi.mock("../../components/configuracoes/BarraPerfis", () => ({
  BarraPerfis: ({ children }) => children,
}));
vi.mock("../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: vi.fn() },
}));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));

import { ListaEquipe } from "../../components/configuracoes/ListaEquipe";
import { GestaoPerfisTab } from "../../components/configuracoes/GestaoPerfisTab";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => [1] }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const classes = (el) => [...el.classList];
// classes que cortam o texto (reticencias, linha unica, esconder o que passa)
const CORTA = [
  "truncate",
  "text-ellipsis",
  "whitespace-nowrap",
  "overflow-hidden",
];

describe("Item 3: nome do indicador inteiro (classes do rotulo do cartao)", () => {
  it("o rotulo quebra linha e nao corta com reticencias, em nenhuma largura", () => {
    render(React.createElement(ListaEquipe, propsListaEquipe()));
    const rotulos = screen.getAllByTestId("kpi-rotulo");
    expect(rotulos).toHaveLength(5); // sinal positivo
    for (const r of rotulos) {
      const cl = classes(r);
      for (const k of CORTA) expect(cl, r.textContent).not.toContain(k);
      // nenhuma variante (md:, max-md:, container query) reabre a elipse ou a linha unica
      expect(
        cl.filter((c) =>
          /(^|:)(truncate|text-ellipsis|whitespace-nowrap|overflow-hidden)$/.test(
            c,
          ),
        ),
        r.textContent,
      ).toEqual([]);
      expect(cl.some((c) => c.includes("@container"))).toBe(true); // sinal positivo: as classes do cartao estreito existem
    }
  });
});

describe("Item 6: barra Salvar no celular (GestaoPerfisTab renderizada)", () => {
  const perfil = {
    id: 60,
    codigo: "CST_abc",
    nome: "Noite",
    organizacaoSaudeId: "org-1",
  };
  const catalogo = [
    {
      permissaoId: 1,
      codigo: "AGENDA_VER",
      nome: "Ver agenda",
      moduloCodigo: "AGENDA",
    },
  ];
  const usuarios = [
    { id: "u1", nomeCompleto: "Mariana Lima", perfilAcessoId: 60, ativo: true },
    {
      id: "u2",
      nomeCompleto: "Beatriz Silva",
      perfilAcessoId: 60,
      ativo: true,
    },
  ];
  async function barra() {
    render(
      React.createElement(GestaoPerfisTab, {
        perfisAcesso: [perfil],
        permissoes: catalogo,
        usuarios,
        fetchHeaders: async () => ({}),
        onReload: vi.fn(),
        onBack: vi.fn(),
        onSaved: vi.fn(),
        onDirtyChange: vi.fn(),
        canEdit: true,
        perfilParaAbrir: 60,
      }),
    );
    await screen.findByText(/Editar perfil:/);
    await waitFor(() =>
      expect(
        within(
          screen.getByRole("radiogroup", { name: "Nível em Agenda" }),
        ).getByRole("radio", { name: "Só ver" }),
      ).toBeEnabled(),
    );
    return screen.getByTestId("perfil-barra-salvar");
  }
  it("acima de 767px a barra e flex (nao hidden)", async () => {
    const cl = classes(await barra());
    expect(cl).toContain("flex");
    expect(cl).not.toContain("hidden");
    expect(cl).not.toContain("max-[767px]:hidden");
  });
  it("ate 767px: o trecho de membros some e o resto quebra linha sem cortar e sem reticencias", async () => {
    const b = await barra();
    const membros = within(b).getByTestId("perfil-barra-membros"); // sinal positivo: o trecho existe
    expect(classes(membros)).toContain("max-[767px]:hidden");
    const resto = within(b).getByTestId("perfil-barra-resto");
    expect(classes(resto)).toContain("max-[767px]:block");
    const texto = within(b).getByTestId("perfil-barra-texto");
    // o texto inteiro aparece: ate 767px sai da linha unica e do corte
    expect(classes(texto)).toEqual(
      expect.arrayContaining([
        "max-[767px]:whitespace-normal",
        "max-[767px]:overflow-visible",
        "max-[767px]:basis-full",
      ]),
    );
    for (const el of [texto, resto, membros]) {
      expect(
        classes(el).filter((c) =>
          /^max-\[767px\]:(truncate|text-ellipsis|whitespace-nowrap|overflow-hidden)$/.test(
            c,
          ),
        ),
      ).toEqual([]);
    }
  });
  it("acima de 767px nenhuma classe esconde os membros nem trava o resto", async () => {
    const b = await barra();
    const membros = within(b).getByTestId("perfil-barra-membros");
    expect(classes(membros)).not.toContain("hidden");
    const resto = within(b).getByTestId("perfil-barra-resto");
    for (const k of CORTA) expect(classes(resto)).not.toContain(k);
  });
});
