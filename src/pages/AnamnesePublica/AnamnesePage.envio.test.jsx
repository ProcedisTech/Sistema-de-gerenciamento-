import React, { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnamnesePage } from "./AnamnesePage.jsx";

vi.mock("../../config/apiEnv", () => ({
  resolveApiUrl: (path) => path,
}));

function renderizar() {
  return render(
    <StrictMode>
      <AnamnesePage />
    </StrictMode>,
  );
}

function responderLookup() {
  return Promise.resolve({
    ok: true,
    json: async () => ({
      status: "PENDENTE",
      pacienteNome: "Ana",
      modelo: { nome: "Ficha", anamneseId: "a1", categorias: [] },
    }),
  });
}

describe("AnamnesePage recusa e envio", () => {
  beforeEach(() => {
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    window.history.pushState({}, "", "/anamnese?clinic=sol&cpf=52998224725");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.pushState({}, "", "/");
  });

  it("sem a clínica avisa e não busca", async () => {
    window.history.pushState({}, "", "/anamnese");
    renderizar();
    expect(
      await screen.findByText(
        "O link acessado é inválido (parâmetro clinic ausente).",
      ),
    ).toBeInTheDocument();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("recusa com o corpo medido e volta à recepção", async () => {
    fetch.mockImplementation((url) => {
      if (String(url).includes("/lookup")) return responderLookup();
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    renderizar();
    await userEvent.click(
      await screen.findByRole("button", { name: "Continuar" }),
    );
    await waitFor(() =>
      expect(
        fetch.mock.calls.some((chamada) =>
          String(chamada[0]).includes("/lookup"),
        ),
      ).toBe(true),
    );
    const lookup = String(
      fetch.mock.calls.find((chamada) =>
        String(chamada[0]).includes("/lookup"),
      )[0],
    );
    expect(lookup).toContain("cpf=52998224725");
    expect(lookup).toContain("clinic=sol");

    await userEvent.click(
      await screen.findByRole("button", { name: "Não desejo preencher" }),
    );
    await waitFor(() =>
      expect(
        fetch.mock.calls.some((chamada) =>
          String(chamada[0]).includes("/recusar"),
        ),
      ).toBe(true),
    );
    const recusa = fetch.mock.calls.find((chamada) =>
      String(chamada[0]).includes("/recusar"),
    );
    expect(JSON.parse(recusa[1].body)).toEqual({
      cpf: "52998224725",
      clinic: "sol",
    });
    expect(recusa[1].headers["Content-Type"]).toBe("application/json");
    expect(recusa[1].headers["X-Requested-With"]).toBe("XMLHttpRequest");
    expect(
      await screen.findByRole("heading", { name: "Peça à recepção" }),
    ).toBeInTheDocument();
  });

  it("envia depois do aceite e da assinatura", async () => {
    fetch.mockImplementation((url) => {
      if (String(url).includes("/lookup")) return responderLookup();
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    renderizar();
    await userEvent.click(
      await screen.findByRole("button", { name: "Continuar" }),
    );
    await userEvent.click(
      await screen.findByRole("button", { name: /Continuar para assinatura/ }),
    );
    await screen.findByText("Declaração do Paciente");
    await userEvent.click(screen.getByText("Aceito o termo"));
    await userEvent.click(
      screen.getByRole("button", { name: "Assinar agora" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }),
    );
    await waitFor(() =>
      expect(
        fetch.mock.calls.some((chamada) =>
          String(chamada[0]).includes("/responder"),
        ),
      ).toBe(true),
    );
    const envio = fetch.mock.calls.find((chamada) =>
      String(chamada[0]).includes("/responder"),
    );
    const corpo = JSON.parse(envio[1].body);
    expect(corpo.cpf).toBe("52998224725");
    expect(corpo.clinic).toBe("sol");
    expect(corpo.anamneseId).toBe("a1");
    expect(corpo.assinatura).toBe("assinado");
    expect(envio[1].headers["X-Requested-With"]).toBe("XMLHttpRequest");
    expect(await screen.findByText("Obrigado, Ana.")).toBeInTheDocument();
    expect(screen.getByText("Enviado com sucesso!")).toBeInTheDocument();
  });
});
