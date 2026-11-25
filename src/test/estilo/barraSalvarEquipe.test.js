// Barra Salvar do editor de perfil (D4 + decisao 6): a garantia vive nas classes Tailwind do elemento renderizado.
// Antes da onda (CSS): a barra trocava SO pela largura (@media 767px; icone 399px), nunca por toque.
// O jsdom nao aplica CSS: o teste le as classes exatas (max-[767px]: = max-width 767; min-[1024px]: = a partir de 1024).
import React from "react";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GestaoPerfisTab } from "../../components/configuracoes/GestaoPerfisTab";

vi.mock("../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: vi.fn() },
}));
vi.mock("../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));

const catalogo = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    nome: "Ver agenda",
    moduloCodigo: "AGENDA",
  },
  {
    permissaoId: 2,
    codigo: "AGENDA_CRIAR",
    nome: "Criar agendamentos",
    moduloCodigo: "AGENDA",
  },
];
const perfil = {
  id: 60,
  codigo: "CST_abc",
  nome: "Noite",
  organizacaoSaudeId: "org-1",
};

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

// Perfil sem membros: aparecem os 3 botoes (Excluir, Cancelar, Salvar).
async function montar() {
  const { container } = render(
    React.createElement(GestaoPerfisTab, {
      perfisAcesso: [perfil],
      permissoes: catalogo,
      usuarios: [],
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
  return {
    barra: screen.getByTestId("perfil-barra-salvar"),
    form: container.querySelector("form"),
  };
}
const classes = (el) =>
  (el.getAttribute("class") || "").split(/\s+/).filter(Boolean);
const botoesDaBarra = (barra) => within(barra).getAllByRole("button");

const M = "max-[767px]:";

describe("barra Salvar: ate 767px (celular), so por largura", () => {
  it("separador some; texto ocupa a linha toda", async () => {
    const { barra } = await montar();
    expect(classes(within(barra).getByTestId("perfil-barra-sep"))).toContain(
      `${M}hidden`,
    );
    expect(classes(within(barra).getByTestId("perfil-barra-texto"))).toContain(
      `${M}basis-full`,
    );
  });
  it("os 3 botoes: min-height 44px e crescem (grow)", async () => {
    const { barra } = await montar();
    const botoes = botoesDaBarra(barra);
    expect(botoes.map((b) => b.textContent.trim())).toEqual([
      "Excluir perfil",
      "Cancelar",
      "Salvar perfil",
    ]);
    for (const b of botoes) {
      expect(classes(b), b.textContent).toContain(`${M}min-h-[44px]`);
      expect(classes(b), b.textContent).toContain(`${M}grow`);
    }
  });
  it("a barra sobe acima da navegacao (bottom-16), com px 16 / py 10 e quebra de linha", async () => {
    const { barra } = await montar();
    const c = classes(barra);
    for (const k of ["bottom-16", "flex-wrap", "px-4", "py-2.5"])
      expect(c).toContain(`${M}${k}`);
  });
  it("o formulario reserva 96px (pb-24) embaixo", async () => {
    const { form } = await montar();
    expect(classes(form)).toContain(`${M}pb-24`);
  });
  it("nenhum trecho da barra muda font-size nem padding de botao ate 767", async () => {
    const { barra } = await montar();
    const ruins = (el) =>
      classes(el).filter((k) =>
        /^max-\[767px\]:(text-\[?\d|text-(xs|sm|base|lg|xl)|p[xytblr]?-)/.test(
          k,
        ),
      );
    for (const b of botoesDaBarra(barra))
      expect(ruins(b), b.textContent).toEqual([]);
    for (const el of barra.querySelectorAll("*"))
      expect(ruins(el), el.tagName).toEqual([]);
    // o padding da propria barra (px-4 py-2.5) e permitido
    expect(classes(barra)).toEqual(
      expect.arrayContaining([`${M}px-4`, `${M}py-2.5`]),
    );
  });
  it("nada disso depende de toque: a barra e o formulario nao usam o prefixo toque:", async () => {
    const { barra, form } = await montar();
    for (const el of [form, barra, ...barra.querySelectorAll("*")])
      expect(
        classes(el).filter((k) => k.startsWith("toque:")),
        el.tagName,
      ).toEqual([]);
  });
});

describe("barra Salvar: icones somem so abaixo de 400px", () => {
  it("icones de Salvar e Excluir somem em max-[399px]; Cancelar nao tem icone", async () => {
    const { barra } = await montar();
    for (const id of ["perfil-barra-ico-salvar", "perfil-barra-ico-excluir"]) {
      const c = classes(within(barra).getByTestId(id));
      expect(c, id).toContain("max-[399px]:hidden");
      expect(c, id).not.toContain("hidden"); // fora do @media o icone nao e escondido
      expect(c, id).not.toContain(`${M}hidden`); // 400-767 ainda aparece
    }
    expect(
      within(barra)
        .getByRole("button", { name: "Cancelar" })
        .querySelector("svg"),
    ).toBeNull();
  });
});

describe("barra Salvar: 768 em diante (posicao e deslocamento)", () => {
  it("fixa embaixo, acima do conteudo; de 768 a 1023 encosta na esquerda (left-0, px-6)", async () => {
    const { barra } = await montar();
    const c = classes(barra);
    for (const k of ["fixed", "bottom-0", "left-0", "right-0", "z-40", "px-6"])
      expect(c).toContain(k);
  });
  it("a partir de 1024 desloca 220px (menu lateral) e px-8; sem deslocamento antes", async () => {
    const { barra } = await montar();
    const c = classes(barra);
    expect(c).toContain("min-[1024px]:left-[220px]");
    expect(c).toContain("min-[1024px]:px-8");
    expect(c).not.toContain("left-[220px]"); // sem prefixo seria 220 tambem em 768-1023
  });
  it("texto flex-1 e formulario com padding-bottom 72px", async () => {
    const { barra, form } = await montar();
    expect(classes(within(barra).getByTestId("perfil-barra-texto"))).toContain(
      "flex-1",
    );
    expect(classes(form)).toContain("pb-[72px]");
  });
  it("nada some fora do celular: separador e icones nao tem 'hidden' sem prefixo", async () => {
    const { barra } = await montar();
    for (const id of [
      "perfil-barra-sep",
      "perfil-barra-ico-salvar",
      "perfil-barra-ico-excluir",
    ]) {
      expect(classes(within(barra).getByTestId(id)), id).not.toContain(
        "hidden",
      );
    }
  });
  it("grade lateral (coluna do resumo) so a partir de 1280 (xl:)", async () => {
    await montar();
    const aside = screen.getByTestId("perfil-coluna-resumo");
    expect(classes(aside)).toContain("xl:sticky");
    expect(classes(aside)).not.toContain("lg:sticky");
    const grade = aside.parentElement;
    expect(classes(grade)).toContain("grid-cols-1");
    expect(classes(grade)).toContain("xl:grid-cols-[minmax(0,1fr)_320px]");
  });
});
