import React, { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AnamnesePage } from "./AnamnesePage.jsx";
import { desenharTraco, prepararQuadro } from "./quadroDeTeste.js";

vi.mock("../../config/apiEnv", () => ({ resolveApiUrl: (path) => path }));

const CPF = "52998224725";
const CPF_FORMATADO = "529.982.247-25";
const CODIGO = "123456";
const TERMO = "Declaro que li e concordo com o tratamento dos meus dados.";
const NOME = "Ana Secreta";

const resp = (corpo, status = 200) => ({
  ok: status < 400,
  status,
  json: async () => corpo,
});
const carga = (textoDeclaracao) => ({
  status: "PENDENTE",
  pacienteNome: NOME,
  modelo: { nome: "Ficha", anamneseId: "a1", categorias: [], textoDeclaracao },
});

// lookup: sem codigo -> CODIGO_NECESSARIO; com codigo -> `comCodigo` (carga completa por padrao)
function montarFetch({ comCodigo, responder, recusar, textoDeclaracao = TERMO } = {}) {
  fetch.mockImplementation((url, opc) => {
    const u = String(url);
    if (u.includes("/lookup")) {
      const { codigo } = JSON.parse(opc.body);
      if (!codigo) return Promise.resolve(resp({ status: "CODIGO_NECESSARIO", pacienteNome: NOME }));
      return Promise.resolve(resp(comCodigo ?? carga(textoDeclaracao)));
    }
    if (u.includes("/responder")) return Promise.resolve(responder ?? resp({}));
    if (u.includes("/recusar")) return Promise.resolve(recusar ?? resp({}));
    return Promise.resolve(resp({}));
  });
}

const chamadas = (parte) => fetch.mock.calls.filter((c) => String(c[0]).includes(parte));
const corpoDe = (c) => JSON.parse(c[1].body);

const renderizar = () =>
  render(
    <StrictMode>
      <AnamnesePage />
    </StrictMode>,
  );
const digitarCpf = async () => {
  await userEvent.type(screen.getByLabelText("CPF do Paciente"), CPF);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
};
const digitarCodigo = async () => {
  await userEvent.type(await screen.findByLabelText("Código"), CODIGO);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
};
const entrar = async () => {
  await digitarCpf();
  await digitarCodigo();
};
const ateAssinatura = async () => {
  await entrar();
  await userEvent.click(await screen.findByRole("button", { name: /Continuar para assinatura/ }));
  await screen.findByText("Declaração do Paciente");
};
const assinarEEnviar = async () => {
  desenharTraco();
  await userEvent.click(screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }));
};

describe("AnamnesePage codigo e termo", () => {
  beforeEach(() => {
    prepararQuadro();
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    window.history.pushState({}, "", "/anamnese?clinic=sol");
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    window.localStorage.clear();
    window.sessionStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it("1. CPF fica fora do endereco e de toda URL de fetch (so no corpo)", async () => {
    montarFetch();
    renderizar();
    await digitarCpf();
    await screen.findByLabelText("Código"); // tela assentou
    expect(window.location.href).not.toMatch(/cpf/i);
    expect(window.location.href).not.toContain(CPF);
    expect(window.location.href).not.toContain(CPF_FORMATADO);
    expect(fetch).toHaveBeenCalled();
    for (const [url] of fetch.mock.calls) {
      expect(String(url)).not.toMatch(/cpf/i);
      expect(String(url)).not.toContain(CPF);
    }
    expect(corpoDe(chamadas("/lookup")[0]).cpf).toBe(CPF);
  });

  it("2. link antigo com cpf=: endereco perde cpf, mantem clinic, campo vazio", async () => {
    window.history.pushState({}, "", `/anamnese?clinic=x&cpf=${CPF}`);
    renderizar();
    const campo = await screen.findByLabelText("CPF do Paciente");
    await waitFor(() => expect(window.location.search).toBe("?clinic=x"));
    expect(window.location.href).not.toContain(CPF);
    expect(campo).toHaveValue("");
  });

  it("3. CODIGO_NECESSARIO: so o passo do codigo, sem nome, pergunta ou formulario", async () => {
    montarFetch();
    renderizar();
    await digitarCpf();
    expect(await screen.findByRole("heading", { name: "Código de confirmação" })).toBeInTheDocument();
    expect(screen.getByLabelText("Código")).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(NOME))).toBeNull();
    expect(screen.queryByText(/preencha sua anamnese/i)).toBeNull();
    expect(screen.queryByRole("button", { name: /Continuar para assinatura/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Não desejo preencher" })).toBeNull();
  });

  it("4. CODIGO_INCORRETO: mensagem, continua no passo do codigo, nada do paciente", async () => {
    montarFetch({ comCodigo: { status: "CODIGO_INCORRETO", pacienteNome: NOME } });
    renderizar();
    await entrar();
    expect(
      await screen.findByText("Código incorreto. Confira os 6 dígitos e tente novamente."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Código")).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(NOME))).toBeNull();
    expect(screen.queryByRole("button", { name: /Continuar para assinatura/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Peça à recepção" })).toBeNull();
  });

  it("5. INEXISTENTE direto do CPF e depois de um codigo: Peça à recepção sem nome", async () => {
    fetch.mockImplementation(() => Promise.resolve(resp({ status: "INEXISTENTE" })));
    const a = renderizar();
    await digitarCpf();
    await screen.findByRole("heading", { name: "Peça à recepção" });
    expect(screen.getByText(/^Olá\. Para preencher sua ficha/)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(NOME))).toBeNull();
    a.unmount();

    montarFetch({ comCodigo: { status: "INEXISTENTE" } });
    renderizar();
    await entrar();
    await screen.findByRole("heading", { name: "Peça à recepção" });
    expect(screen.getByText(/^Olá\. Para preencher sua ficha/)).toBeInTheDocument();
    expect(screen.queryByText(new RegExp(NOME))).toBeNull();
  });

  it("6. codigo certo abre o formulario; responder e recusar levam codigo", async () => {
    montarFetch();
    const a = renderizar();
    await entrar();
    await userEvent.click(await screen.findByRole("button", { name: "Não desejo preencher" }));
    await waitFor(() => expect(chamadas("/recusar")).toHaveLength(1));
    expect(corpoDe(chamadas("/recusar")[0]).codigo).toBe(CODIGO);
    a.unmount();

    fetch.mockClear();
    montarFetch();
    renderizar();
    await ateAssinatura();
    await userEvent.click(screen.getByText("Aceito o termo"));
    await assinarEEnviar();
    await screen.findByText("Enviado com sucesso!");
    expect(corpoDe(chamadas("/responder")[0]).codigo).toBe(CODIGO);
  });

  it("7. codigo nao vai para endereco, localStorage nem sessionStorage", async () => {
    montarFetch();
    renderizar();
    await ateAssinatura();
    await userEvent.click(screen.getByText("Aceito o termo"));
    await assinarEEnviar();
    await screen.findByText("Enviado com sucesso!");
    expect(window.location.href).not.toContain(CODIGO);
    const guardado = JSON.stringify({ ...window.localStorage }) + JSON.stringify({ ...window.sessionStorage });
    expect(guardado).not.toContain(CODIGO);
    expect(guardado).not.toContain(CPF);
  });

  it("8. com texto: texto na tela, sem aceite nao envia, com aceite manda aceiteTermo e termoAceito exato", async () => {
    montarFetch();
    renderizar();
    await ateAssinatura();
    expect(screen.getByText(TERMO)).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    await assinarEEnviar();
    expect(await screen.findByText("Você precisa aceitar o termo para continuar.")).toBeInTheDocument();
    expect(chamadas("/responder")).toHaveLength(0);

    await userEvent.click(screen.getByText("Aceito o termo"));
    await userEvent.click(screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }));
    await screen.findByText("Enviado com sucesso!");
    const corpo = corpoDe(chamadas("/responder")[0]);
    expect(corpo.aceiteTermo).toBe(true);
    expect(corpo.termoAceito).toBe(TERMO);
  });

  it("9. sem texto: sem caixa, envia mesmo assim, corpo sem aceiteTermo/termoAceito", async () => {
    montarFetch({ textoDeclaracao: "" });
    renderizar();
    await ateAssinatura();
    expect(screen.queryByText("Aceito o termo")).toBeNull();
    expect(screen.queryByRole("checkbox")).toBeNull();
    await assinarEEnviar();
    await screen.findByText("Enviado com sucesso!");
    expect(chamadas("/responder")).toHaveLength(1);
    const corpo = corpoDe(chamadas("/responder")[0]);
    expect(corpo).not.toHaveProperty("aceiteTermo");
    expect(corpo).not.toHaveProperty("termoAceito");
    expect(corpo.codigo).toBe(CODIGO);
  });

  it.each([
    [403, "Código de confirmação inválido."],
    [409, "O texto do termo mudou. Recarregue a página e leia o termo novamente."],
  ])("10. responder %i mostra a mensagem do servidor e nao vai ao sucesso", async (status, message) => {
    montarFetch({ responder: resp({ message }, status) });
    renderizar();
    await ateAssinatura();
    await userEvent.click(screen.getByText("Aceito o termo"));
    await assinarEEnviar();
    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(chamadas("/responder")).toHaveLength(1);
    expect(screen.queryByText("Enviado com sucesso!")).toBeNull();
    expect(screen.getByText("Declaração do Paciente")).toBeInTheDocument();
  });
});
