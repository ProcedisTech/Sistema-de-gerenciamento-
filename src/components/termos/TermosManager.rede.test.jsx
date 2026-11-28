import React from "react";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createMemoryRouter, RouterProvider } from "react-router";
import { flushSync } from "react-dom";
import { ToastProvider } from "../../contexts/ToastContext.jsx";
import { criarRotas } from "../../rotas/roteador.jsx";
import { TermosManager } from "./TermosManager.jsx";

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
  useProcedimentosOptions: () => ({ options: [], loading: false }),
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
});
