// Rede de caixa-preta (lote 9T-30): o que o formulário carrega, zera e grava.
import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router";
import { flushSync } from "react-dom";
import { ToastProvider } from "../../contexts/ToastContext.jsx";
import { criarRotas } from "../../rotas/roteador.jsx";
import { TermosManager } from "./TermosManager.jsx";
import { termosApi } from "../../services/api";

vi.mock("../../services/api", () => ({
  termosApi: {
    list: vi.fn(),
    update: vi.fn(async () => ({})),
    create: vi.fn(async () => ({})),
  },
}));
vi.mock("../../hooks/useProcedimentosOptions", () => ({
  useProcedimentosOptions: () => ({
    options: [{ id: "p1", nomeProcedimento: "Toxina Botulínica" }],
    loading: false,
  }),
}));

window.matchMedia ??= () => ({
  matches: true,
  addEventListener() {},
  removeEventListener() {},
});

const LINHA = {
  id: 7,
  titulo: "Meu termo",
  conteudo: "<p>x</p>",
  autoAssinarProfissional: true,
  procedimentosVinculados: [{ catalogoProcedimentoSaudeId: "p1" }],
};
const ZERADO = {
  autoAssinarProfissional: false,
  catalogoProcedimentoSaudeIds: [],
};

function montar(caminho = "/configuracoes/termos") {
  const roteador = createMemoryRouter(criarRotas(<TermosManager />), {
    initialEntries: [caminho],
  });
  render(
    <ToastProvider>
      <RouterProvider router={roteador} flushSync={flushSync} />
    </ToastProvider>,
  );
}
const clicar = async (name) =>
  fireEvent.click((await screen.findAllByRole("button", { name }))[0]);
const salvar = async (api = termosApi.create) => {
  await clicar(/^Salvar$/);
  await waitFor(() => expect(api).toHaveBeenCalled());
  return api.mock.calls.at(-1);
};
const preencher = async () => {
  await screen.findByRole("heading", { name: /Novo Termo/i });
  fireEvent.change(screen.getByPlaceholderText(/Termo de Consentimento/i), {
    target: { value: "  Novo  " },
  });
  await clicar(/Inserir Intro Básica/i);
};
const abrirEVoltar = async () => {
  fireEvent.click(await screen.findByText("Meu termo"));
  await clicar(/Editar/);
  await screen.findByRole("heading", { name: /Editar Termo/i });
  await clicar(/Voltar/);
  await screen.findByRole("button", { name: /Novo Termo/i });
};

beforeEach(() => {
  termosApi.list.mockReset().mockResolvedValue([LINHA]);
  termosApi.create.mockClear();
  termosApi.update.mockClear();
});
afterEach(cleanup);

describe("TermosManager · lote 9T-30", () => {
  it("abrir pelo endereço grava o corpo completo, com a assinatura da linha", async () => {
    montar("/configuracoes/termos/7");
    await screen.findByDisplayValue("Meu termo");
    const [id, corpo] = await salvar(termosApi.update);
    expect(String(id)).toBe("7");
    expect(corpo).toEqual({
      titulo: "Meu termo",
      conteudo: "<p>x</p>",
      autoAssinarProfissional: true,
      naturezaCodigo: "INSTITUCIONAL",
      ativo: true,
      catalogoProcedimentoSaudeIds: ["p1"],
    });
  });

  it("abrir pela lista leva assinatura e vínculos da linha", async () => {
    montar();
    fireEvent.click(await screen.findByText("Meu termo"));
    await clicar(/Editar/);
    await screen.findByRole("heading", { name: /Editar Termo/i });
    const [, corpo] = await salvar(termosApi.update);
    expect(corpo).toMatchObject({
      autoAssinarProfissional: true,
      catalogoProcedimentoSaudeIds: ["p1"],
    });
  });

  it("depois de editar e voltar, o termo novo sai zerado e com título aparado", async () => {
    montar();
    await abrirEVoltar();
    await clicar(/Novo Termo/i);
    await preencher();
    const [corpo] = await salvar();
    expect(corpo).toMatchObject({ ...ZERADO, titulo: "Novo" });
    expect(Object.keys(corpo).sort()).toEqual([
      "ativo",
      "autoAssinarProfissional",
      "catalogoProcedimentoSaudeIds",
      "conteudo",
      "naturezaCodigo",
      "titulo",
    ]);
  });

  it("o modelo sai sem assinatura e sem vínculo", async () => {
    montar();
    await abrirEVoltar();
    await clicar(/Usar Template/i);
    fireEvent.click(screen.getByText("TCLE Toxina Botulínica"));
    await screen.findByDisplayValue("TCLE - Toxina Botulínica");
    const [corpo] = await salvar();
    expect(corpo).toMatchObject(ZERADO);
  });

  it("os botões do estado vazio e o rótulo da natureza", async () => {
    termosApi.list.mockResolvedValue([]);
    montar();
    const modelo = await screen.findByRole("button", {
      name: /Usar Template LGPD/i,
    });
    expect(modelo.getAttribute("type")).toBe("button");
    fireEvent.click(modelo);
    await screen.findByRole("heading", { name: /Novo Termo/i });
    const rotulo = document.querySelector("#naturezaCodigo").parentElement;
    expect(rotulo.tagName).toBe("LABEL");
    expect([...rotulo.classList].sort()).toEqual(
      [
        "bg-[#f8fafc]",
        "border",
        "border-[#e2e8f0]",
        "cursor-pointer",
        "gap-2",
        "h-9",
        "hidden",
        "items-center",
        "px-3",
        "rounded-lg",
        "sm:inline-flex",
      ].sort(),
    );
  });

  it.each([
    ["ausente", undefined, false],
    ["nula", null, false],
    ["zero", 0, 0],
  ])(
    "assinatura %s na linha aberta pela lista grava o esperado",
    async (_nome, valor, gravado) => {
      termosApi.list.mockResolvedValue([
        { ...LINHA, autoAssinarProfissional: valor },
      ]);
      montar();
      fireEvent.click(await screen.findByText("Meu termo"));
      await clicar(/Editar/);
      await screen.findByRole("heading", { name: /Editar Termo/i });
      const [, corpo] = await salvar(termosApi.update);
      expect(corpo.autoAssinarProfissional).toBe(gravado);
    },
  );
});
