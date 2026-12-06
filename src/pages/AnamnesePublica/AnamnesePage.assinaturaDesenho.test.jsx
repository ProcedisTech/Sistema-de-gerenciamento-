import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { AnamnesePage } from "./AnamnesePage.jsx";
import { PNG_DO_QUADRO, desenharTraco, prepararQuadro } from "./quadroDeTeste.js";

vi.mock("../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
vi.mock("../../components/anamnese/AnamneseDocumentoAssinadoView.jsx", () => ({
  AnamneseDocumentoView: () => <div data-testid="documento-view">DOC</div>,
}));

const CPF = "52998224725";
const CODIGO = "123456";
const MSG_ASSINE = "Por favor, assine antes de enviar.";

const resp = (corpo, status = 200) => ({ ok: status < 400, status, json: async () => corpo });
const carga = (extra = {}) => ({
  status: "PENDENTE",
  pacienteNome: "Ana",
  modelo: { nome: "Ficha", anamneseId: "a1", categorias: [], textoDeclaracao: "Termo de teste." },
  ...extra,
});

function montarFetch(lookup = carga()) {
  fetch.mockImplementation((url, opc) => {
    const u = String(url);
    if (u.includes("/lookup")) {
      const semCodigo = !JSON.parse(opc.body).codigo;
      return Promise.resolve(resp(semCodigo ? { status: "CODIGO_NECESSARIO", pacienteNome: "Ana" } : lookup));
    }
    return Promise.resolve(resp({}));
  });
}
const posts = () => fetch.mock.calls.filter((c) => String(c[0]).includes("/responder"));
const corpoEnviado = () => JSON.parse(posts()[0][1].body);

async function entrar() {
  render(<AnamnesePage />);
  await userEvent.type(screen.getByLabelText("CPF do Paciente"), CPF);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  await userEvent.type(await screen.findByLabelText("Código"), CODIGO);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
}
async function ateAssinatura() {
  await entrar();
  await userEvent.click(await screen.findByRole("button", { name: /Continuar para assinatura/ }));
  await screen.findByText("Declaração do Paciente");
}
const enviar = (nome = "Confirmar e Enviar Anamnese") => userEvent.click(screen.getByRole("button", { name: nome }));
const aceitarTermo = () => userEvent.click(screen.getByRole("checkbox"));

describe("AnamnesePage assinatura por desenho", () => {
  beforeEach(() => {
    prepararQuadro();
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    window.history.pushState({}, "", "/anamnese?clinic=sol");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it("1. sem traco: nao faz POST de /responder e pede para assinar", async () => {
    montarFetch();
    await ateAssinatura();
    await aceitarTermo();
    await enviar();
    expect(await screen.findByText(MSG_ASSINE)).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it("2. com traco: assinatura enviada e imagem PNG em base64, nao a palavra assinado", async () => {
    montarFetch();
    await ateAssinatura();
    await aceitarTermo();
    desenharTraco();
    await enviar();
    await screen.findByText("Enviado com sucesso!");
    const { assinatura } = corpoEnviado();
    expect(assinatura).toMatch(/^data:image\/png;base64,/);
    expect(assinatura).toBe(PNG_DO_QUADRO);
    expect(assinatura).not.toBe("assinado");
  });

  it("3. desenhar, limpar e enviar: bloqueia de novo, sem POST", async () => {
    montarFetch();
    await ateAssinatura();
    await aceitarTermo();
    desenharTraco();
    await userEvent.click(screen.getByRole("button", { name: "Limpar" }));
    await enviar();
    expect(await screen.findByText(MSG_ASSINE)).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it("4. o quadro so abre depois de marcar a declaracao, e nao tem o botao Assinar agora", async () => {
    montarFetch();
    await ateAssinatura();
    expect(screen.queryByLabelText("Quadro de assinatura")).toBeNull();
    expect(screen.getByText("Marque para liberar a assinatura.")).toBeInTheDocument();
    await aceitarTermo();
    expect(screen.getByLabelText("Quadro de assinatura").tagName).toBe("CANVAS");
    expect(screen.getByText("Assine no quadro abaixo")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Limpar" })).toBeInTheDocument();
    expect(screen.queryByText("Marque para liberar a assinatura.")).toBeNull();
    expect(screen.queryByRole("button", { name: /Assinar agora/i })).toBeNull();
  });

  it("5. desmarcar fecha o quadro e apaga o traco", async () => {
    montarFetch();
    await ateAssinatura();
    await aceitarTermo();
    desenharTraco();
    await userEvent.click(screen.getByRole("checkbox"));
    expect(screen.queryByLabelText("Quadro de assinatura")).toBeNull();
    expect(screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" })).toBeDisabled();
    await aceitarTermo();
    await enviar();
    expect(await screen.findByText(MSG_ASSINE)).toBeInTheDocument();
    expect(posts()).toHaveLength(0);
  });

  it("6. modo confirmacao (profissional ja preencheu): sem traco nao envia; com traco envia a imagem", async () => {
    montarFetch(carga({ modoConfirmacao: true, documento: { id: "doc-1" }, hydrationToken: "tok" }));
    await entrar();
    await userEvent.click(await screen.findByRole("button", { name: "Confirmar e assinar" }));
    await screen.findByText("Declaração do Paciente");
    await aceitarTermo();
    await enviar("Confirmar e assinar");
    expect(await screen.findByText(MSG_ASSINE)).toBeInTheDocument();
    expect(posts()).toHaveLength(0);

    desenharTraco();
    await enviar("Confirmar e assinar");
    await screen.findByText("Enviado com sucesso!");
    expect(corpoEnviado().assinatura).toBe(PNG_DO_QUADRO);
  });
});
