import React, { StrictMode } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { AnamnesePage } from "./AnamnesePage.jsx";

vi.mock("../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
vi.mock("../../components/anamnese/DynamicQuestion.jsx", () => ({
  DynamicQuestion: (p) => (
    <button
      type="button"
      onClick={() =>
        p.onChange({ perguntaId: p.pergunta.id, respostaTexto: "abc" })
      }
    >
      responder
    </button>
  ),
}));

const lookup = {
  status: "PENDENTE",
  pacienteNome: "Ana",
  modelo: {
    nome: "Ficha X",
    anamneseId: "a1",
    categorias: [
      {
        id: 1,
        nome: "Geral",
        perguntas: [{ perguntaId: 10, tipo: "texto", obrigatorio: true }],
      },
    ],
  },
};

async function entrar() {
  render(
    <StrictMode>
      <AnamnesePage />
    </StrictMode>,
  );
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
}

const botao = (name) => screen.getByRole("button", { name });

describe("AnamnesePage: caminho ate a assinatura", () => {
  beforeEach(() => {
    vi.stubGlobal(
      "fetch",
      vi.fn((url) => {
        const recusa = String(url).includes("/recusar");
        return Promise.resolve({
          ok: !recusa,
          status: recusa ? 409 : 200,
          json: () => Promise.resolve(recusa ? {} : lookup),
        });
      }),
    );
    window.history.pushState({}, "", "/anamnese?clinic=sol&cpf=52998224725");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, "", "/");
  });

  it("em StrictMode a consulta chega ao formulario", async () => {
    await entrar();
    expect(
      await screen.findByRole("heading", { name: "Ficha X" }),
    ).toBeInTheDocument();
  });

  it("ir para a assinatura apaga o erro que estava na tela", async () => {
    await entrar();
    await userEvent.click(
      await screen.findByRole("button", { name: "responder" }),
    );
    await userEvent.click(botao("Não desejo preencher"));
    const erro = /solicitação ativa/;
    expect(await screen.findByText(erro)).toBeInTheDocument();
    await userEvent.click(botao(/Continuar para assinatura/));
    expect(screen.getByText("Aceito o termo")).toBeInTheDocument();
    expect(screen.queryByText(erro)).not.toBeInTheDocument();
  });
});
