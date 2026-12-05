import React, { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnamnesePage } from "./AnamnesePage.jsx";
import { desenharTraco, prepararQuadro } from "./quadroDeTeste.js";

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

const TEXTO_TERMO = "Texto do termo de teste.";

// contrato novo: sem codigo o servidor so diz que falta o codigo
function responderLookup(opc) {
  const semCodigo = !JSON.parse(opc.body).codigo;
  return Promise.resolve({
    ok: true,
    json: async () =>
      semCodigo
        ? { status: "CODIGO_NECESSARIO" }
        : {
            status: "PENDENTE",
            pacienteNome: "Ana",
            modelo: {
              nome: "Ficha",
              anamneseId: "a1",
              categorias: [],
              textoDeclaracao: TEXTO_TERMO,
            },
          },
  });
}

async function entrarComCodigo() {
  await userEvent.type(screen.getByLabelText("CPF do Paciente"), "52998224725");
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  await userEvent.type(await screen.findByLabelText("Código"), "123456");
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
}

describe("AnamnesePage recusa e envio", () => {
  beforeEach(() => {
    prepararQuadro();
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener() {},
      removeEventListener() {},
    }));
    window.history.pushState({}, "", "/anamnese?clinic=sol");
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
    fetch.mockImplementation((url, opc) => {
      if (String(url).includes("/lookup")) return responderLookup(opc);
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    renderizar();
    await entrarComCodigo();
    await screen.findByRole("button", { name: "Não desejo preencher" });
    const lookups = fetch.mock.calls.filter((chamada) =>
      String(chamada[0]).includes("/lookup"),
    );
    expect(String(lookups[0][0])).not.toContain("cpf=");
    expect(JSON.parse(lookups[1][1].body)).toEqual({
      cpf: "52998224725",
      clinic: "sol",
      codigo: "123456",
    });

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
      codigo: "123456",
    });
    expect(recusa[1].headers["Content-Type"]).toBe("application/json");
    expect(recusa[1].headers["X-Requested-With"]).toBe("XMLHttpRequest");
    expect(
      await screen.findByRole("heading", { name: "Peça à recepção" }),
    ).toBeInTheDocument();
  });

  it("envia depois do aceite e da assinatura", async () => {
    fetch.mockImplementation((url, opc) => {
      if (String(url).includes("/lookup")) return responderLookup(opc);
      return Promise.resolve({ ok: true, json: async () => ({}) });
    });
    renderizar();
    await entrarComCodigo();
    await userEvent.click(
      await screen.findByRole("button", { name: /Continuar para assinatura/ }),
    );
    await screen.findByText("Declaração do Paciente");
    expect(screen.getByText(TEXTO_TERMO)).toBeInTheDocument();
    await userEvent.click(screen.getByText("Aceito o termo"));
    desenharTraco();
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
    expect(corpo.assinatura).toMatch(/^data:image\/png;base64,/);
    expect(corpo.codigo).toBe("123456");
    expect(corpo.aceiteTermo).toBe(true);
    expect(corpo.termoAceito).toBe(TEXTO_TERMO);
    expect(envio[1].headers["X-Requested-With"]).toBe("XMLHttpRequest");
    expect(await screen.findByText("Obrigado, Ana.")).toBeInTheDocument();
    expect(screen.getByText("Enviado com sucesso!")).toBeInTheDocument();
  });
});
