import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({ metadado: {} }));

vi.mock("../../lib/supabaseClient.js", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({
        data: { session: { user: { user_metadata: fake.metadado } } },
      })),
    },
  },
}));
vi.mock("../../services/api", () => ({
  authHeadersForFetch: vi.fn(async () => ({})),
}));

import { CompletarPerfil } from "./CompletarPerfil";

const resposta = (status, corpo = {}) => ({
  ok: status < 400,
  status,
  json: async () => corpo,
});

describe("CompletarPerfil depois do Cadastre-se", () => {
  beforeEach(() => {
    globalThis.fetch = vi.fn();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("com o nome do cadastro grava o perfil sozinho e segue, sem mostrar a tela", async () => {
    fake.metadado = { nome_completo: "Ana Souza" };
    globalThis.fetch
      .mockResolvedValueOnce(resposta(404))
      .mockResolvedValueOnce(resposta(200));
    const onComplete = vi.fn();
    render(<CompletarPerfil email="ana@clinica.test" onComplete={onComplete} />);
    await waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1));
    const [url, init] = globalThis.fetch.mock.calls[1];
    expect(url).toMatch(/\/api\/auth\/completar-perfil$/);
    expect(JSON.parse(init.body)).toEqual({
      nomeCompleto: "Ana Souza",
      email: "ana@clinica.test",
      telefone: null,
    });
    expect(screen.queryByText("Complete seu perfil")).not.toBeInTheDocument();
  });

  it("se a gravação falha, mostra a tela já com o nome", async () => {
    fake.metadado = { nome_completo: "Ana Souza" };
    globalThis.fetch
      .mockResolvedValueOnce(resposta(404))
      .mockResolvedValueOnce(resposta(500));
    const onComplete = vi.fn();
    render(<CompletarPerfil email="ana@clinica.test" onComplete={onComplete} />);
    expect(await screen.findByLabelText(/Nome completo/)).toHaveValue("Ana Souza");
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("sem nome no cadastro (conta antiga) mostra a tela vazia, sem gravar", async () => {
    fake.metadado = {};
    globalThis.fetch.mockResolvedValueOnce(resposta(404));
    render(<CompletarPerfil email="ana@clinica.test" onComplete={vi.fn()} />);
    expect(await screen.findByLabelText(/Nome completo/)).toHaveValue("");
    expect(globalThis.fetch).toHaveBeenCalledTimes(1);
  });
});
