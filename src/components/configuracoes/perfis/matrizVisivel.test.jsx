import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { GestaoPerfisTab } from "../GestaoPerfisTab";
import fixture from "./__fixtures__/matrizVisivel.json";

// Mesmos mocks do teste ao lado e da captura L0: só o editor, sem rede real.
vi.mock("../../../contexts/useToast.js", () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn() }),
}));
vi.mock("../../../services/api", () => ({
  getApiErrorDetail: (e) => e?.body?.detail || "",
  equipeApi: { list: vi.fn() },
}));
vi.mock("../../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
vi.mock("../../../lib/supabaseClient", () => ({
  supabase: { auth: { getSession: vi.fn(), signInWithPassword: vi.fn() } },
}));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// Catálogo reduzido da captura: Agenda (4, uma é "Aparecer na agenda") e Pacientes (2).
const catalogo = [
  {
    permissaoId: 1,
    codigo: "AGENDA_VER",
    modulo: "Agenda",
    nome: "Ver agenda",
  },
  {
    permissaoId: 2,
    codigo: "AGENDA_CRIAR",
    modulo: "Agenda",
    nome: "Criar agendamentos",
    descricao: "Marcar horário na agenda",
  },
  {
    permissaoId: 3,
    codigo: "AGENDA_EXCLUIR",
    modulo: "Agenda",
    nome: "Excluir agendamentos",
  },
  {
    permissaoId: 4,
    codigo: "AGENDA_APARECER",
    modulo: "Agenda",
    nome: "Aparecer na agenda",
  },
  {
    permissaoId: 5,
    codigo: "PACIENTE_VER",
    modulo: "Pacientes",
    nome: "Ver pacientes",
  },
  {
    permissaoId: 6,
    codigo: "PACIENTE_EDITAR",
    modulo: "Pacientes",
    nome: "Editar pacientes",
  },
];
const perfis = [
  { id: 10, nome: "Recepção", organizacaoSaudeDonaId: 5 },
  { id: 20, nome: "Profissional", codigo: "PROFISSIONAL_CLINICO" },
];

// Procura por data-testid (a matriz nao tem mais classes de CSS proprio).
const porId = (raiz, id, varios = false) => {
  const q = `[data-testid="${id}"]`;
  return varios ? [...raiz.querySelectorAll(q)] : raiz.querySelector(q);
};
const txt = (e) => e.textContent.replace(/\s+/g, " ").trim();

// Mesma extração usada para gerar a fixture a partir do HTML capturado.
function linhasDaMatriz(container) {
  const out = [];
  porId(container, "modulo", true).forEach((m) => {
    out.push(
      `MOD ${txt(porId(m, "modulo-nome"))} | ${txt(porId(m, "modulo-descricao"))}`,
    );
    out.push(
      "  NIVEL " +
        [...m.querySelectorAll("[role=radio]")]
          .map(
            (b) =>
              (b.getAttribute("aria-checked") === "true" ? "*" : "") + txt(b),
          )
          .join(" / "),
    );
    out.push(
      `  CNT ${txt(porId(m, "modulo-contagem"))} | ${m
        .querySelector('[data-testid="modulo-expandir"]')
        ?.getAttribute("aria-expanded")}`,
    );
    m.querySelectorAll("section[role=group]").forEach((s) => {
      out.push(
        `  GRUPO ${txt(s.querySelector("[id^=grp-]"))} ${txt(s.children[0].lastElementChild)}`,
      );
      porId(s, "funcao-item", true).forEach((l) =>
        out.push(
          `    FN ${l.querySelector("input").checked ? "[x] " : "[ ] "}${txt(l)}`,
        ),
      );
    });
  });
  return out;
}

async function abrirPerfil(idsDoServidor) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok: true, json: async () => idsDoServidor }),
  );
  const view = render(
    <GestaoPerfisTab
      perfisAcesso={perfis}
      permissoes={catalogo}
      usuarios={[]}
      fetchHeaders={async () => ({})}
      onReload={vi.fn()}
      onBack={vi.fn()}
      perfilParaAbrir={10}
      onPerfilParaAbrirConsumido={vi.fn()}
      canEdit
    />,
  );
  await screen.findByRole("radiogroup", { name: "Nível em Agenda" });
  await waitFor(() =>
    expect(screen.queryByText(/Carregando permissões/)).not.toBeInTheDocument(),
  );
  return view.container;
}

const nivel = (modulo, nome) =>
  within(
    screen.getByRole("radiogroup", { name: `Nível em ${modulo}` }),
  ).getByRole("radio", { name: nome });

describe("matriz de funções visível no editor (linhas da captura L0)", () => {
  it("todo marcado, Agenda expandida", async () => {
    const c = await abrirPerfil([1, 2, 3, 5, 6]);
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    expect(linhasDaMatriz(c)).toEqual(fixture["todo-marcado-expandido"].linhas);
  });

  it("parcial (Ver e Excluir), Agenda expandida", async () => {
    const c = await abrirPerfil([1, 3]);
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    expect(linhasDaMatriz(c)).toEqual(fixture["parcial-expandido"].linhas);
  });

  it("nenhuma função marcada", async () => {
    const c = await abrirPerfil([]);
    expect(linhasDaMatriz(c)).toEqual(fixture["nenhuma-funcao"].linhas);
  });

  it("nível Agenda: Ver e editar", async () => {
    const c = await abrirPerfil([]);
    fireEvent.click(nivel("Agenda", "Ver e editar"));
    expect(linhasDaMatriz(c)).toEqual(
      fixture["nivel-agenda-ver-e-editar"].linhas,
    );
  });

  it("nível Agenda: Ver e editar e depois Sem acesso", async () => {
    const c = await abrirPerfil([]);
    fireEvent.click(nivel("Agenda", "Ver e editar"));
    fireEvent.click(nivel("Agenda", "Sem acesso"));
    expect(linhasDaMatriz(c)).toEqual(
      fixture["nivel-agenda-sem-acesso"].linhas,
    );
  });

  it("atende na agenda: Sim", async () => {
    const c = await abrirPerfil([]);
    fireEvent.click(
      screen.getByRole("radio", { name: /Sim, atende na agenda/ }),
    );
    expect(linhasDaMatriz(c)).toEqual(fixture["atende-na-agenda-sim"].linhas);
  });

  it("ícones dos módulos são lucide (sem o conjunto do protótipo)", async () => {
    const c = await abrirPerfil([]);
    const icones = porId(c, "modulo-icone", true).map((i) =>
      i.querySelector("svg"),
    );
    expect(icones.length).toBe(2);
    icones.forEach((i) => expect(i).not.toBeNull());
    icones.forEach((i) => expect(i.getAttribute("class")).toMatch(/lucide/));
  });

  it("busca sem acento acha a função e não mostra 'Nenhuma função'", async () => {
    await abrirPerfil([]);
    fireEvent.change(screen.getByLabelText("Buscar função"), {
      target: { value: "horario" },
    });
    expect(screen.getByText("Criar agendamentos")).toBeInTheDocument();
    expect(screen.queryByText(/Nenhuma função/)).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Buscar função"), {
      target: { value: "zzzz" },
    });
    expect(screen.getByText(/Nenhuma função com/)).toBeInTheDocument();
  });
});

describe("linha de função: altura igual ao antes (38px) em qualquer tela", () => {
  it("min-h-[38px] e nenhuma variante de altura (toque: ou largura)", async () => {
    await abrirPerfil([1, 3]);
    fireEvent.click(
      screen.getAllByRole("button", { name: /Escolher funções uma a uma/ })[0],
    );
    const linhas = screen.getAllByTestId("funcao-item");
    expect(linhas.length).toBeGreaterThan(0);
    for (const l of linhas) {
      const c = (l.getAttribute("class") || "").split(/\s+/);
      expect(c).toContain("min-h-[38px]");
      expect(
        c.filter((k) => /min-h-|(^|:)h-/.test(k) && k.includes(":")),
      ).toEqual([]);
    }
  });
});
