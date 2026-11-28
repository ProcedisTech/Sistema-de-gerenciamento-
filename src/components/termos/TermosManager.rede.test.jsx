import React from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router";
import { flushSync } from "react-dom";
import { ToastProvider } from "../../contexts/ToastContext.jsx";
import { criarRotas } from "../../rotas/roteador.jsx";
import { TermosManager } from "./TermosManager.jsx";
import { termosApi } from "../../services/api";

vi.mock("../../services/api", () => ({
  termosApi: {
    list: vi.fn(async () => [
      {
        id: 7,
        titulo: "Termo de Consentimento LGPD",
        conteudo: "<p>x</p>",
        ativo: true,
      },
    ]),
    update: vi.fn(async () => ({})),
    create: vi.fn(async () => ({})),
  },
}));

vi.mock("../../hooks/useProcedimentosOptions", () => ({
  useProcedimentosOptions: () => ({
    options: [
      { id: "p1", nomeProcedimento: "Toxina Botulínica" },
      { id: "p2", nomeProcedimento: "Limpeza de Pele" },
    ],
    loading: false,
  }),
}));

window.matchMedia ??= () => ({
  matches: true,
  addEventListener() {},
  removeEventListener() {},
});

afterEach(cleanup);

function montar(caminho) {
  const roteador = createMemoryRouter(criarRotas(<TermosManager />), {
    initialEntries: [caminho],
  });
  render(
    <ToastProvider>
      <RouterProvider router={roteador} flushSync={flushSync} />
    </ToastProvider>,
  );
}

describe("rede · termos", () => {
  it("a lista oferece um termo novo", async () => {
    montar("/configuracoes/termos");
    expect(
      await screen.findByRole("button", { name: /Novo Termo/i }),
    ).toBeTruthy();
  });

  it("o termo aberto mostra o marcador de nascimento", async () => {
    montar("/configuracoes/termos/7");
    expect(
      await screen.findByDisplayValue("Termo de Consentimento LGPD"),
    ).toBeTruthy();
    await waitFor(() => {
      expect(
        screen.getByText(/\[DATA DE NASCIMENTO DO PACIENTE\]/),
      ).toBeTruthy();
    });
  });

  it("o menu aplica o modelo da toxina como procedimento", async () => {
    montar("/configuracoes/termos");
    fireEvent.click(
      await screen.findByRole("button", { name: /Usar Template/i }),
    );
    fireEvent.click(screen.getByText("TCLE Toxina Botulínica"));
    expect(
      await screen.findByDisplayValue("TCLE - Toxina Botulínica"),
    ).toBeTruthy();
    expect(document.querySelector("#naturezaCodigo").value).toBe(
      "PROCEDIMENTO",
    );
  });

  it("a busca de procedimento filtra e o salvamento manda o id", async () => {
    montar("/configuracoes/termos/novo");
    await screen.findByRole("heading", { name: /Novo Termo/i });
    fireEvent.change(screen.getByPlaceholderText(/Termo de Consentimento/i), {
      target: { value: "Termo teste" },
    });
    fireEvent.click(
      screen.getByRole("button", { name: /Inserir Intro Básica/i }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Nenhum procedimento vinculado/i }),
    );
    fireEvent.change(screen.getByPlaceholderText("Buscar procedimento..."), {
      target: { value: "limpeza" },
    });
    expect(screen.queryByText("Toxina Botulínica")).toBeNull();
    fireEvent.click(screen.getByRole("checkbox", { name: /Limpeza de Pele/i }));
    fireEvent.click(screen.getByRole("button", { name: /^Salvar$/ }));
    await waitFor(() => expect(termosApi.create).toHaveBeenCalled());
    const corpo = termosApi.create.mock.calls.at(-1)[0];
    expect(corpo.catalogoProcedimentoSaudeIds).toEqual(["p2"]);
    expect(corpo.ativo).toBe(true);
    expect(corpo.naturezaCodigo).toBe("INSTITUCIONAL");
    expect(corpo.titulo).toBe("Termo teste");
  });

  it("a lista vazia oferece o modelo LGPD e o termo em branco", async () => {
    termosApi.list.mockResolvedValueOnce([]);
    montar("/configuracoes/termos");
    expect(
      await screen.findByRole("button", { name: /Usar Template LGPD/i }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Criar do zero/i }));
    expect(
      await screen.findByRole("heading", { name: /Novo Termo/i }),
    ).toBeTruthy();
  });

  it("a lista mostra o procedimento do catálogo sem termo", async () => {
    montar("/configuracoes/termos");
    expect(await screen.findByText(/sem termo vinculado/i)).toBeTruthy();
    expect(screen.getByText("Limpeza de Pele")).toBeTruthy();
  });
});
