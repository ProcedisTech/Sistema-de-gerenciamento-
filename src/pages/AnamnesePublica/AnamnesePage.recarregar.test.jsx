import React, { StrictMode } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { AnamnesePage } from "./AnamnesePage.jsx";
import { desenharTraco, prepararQuadro } from "./quadroDeTeste.js";

vi.mock("../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
// Campo de texto controlado + botao de vinculo: expoe o que a pagina entrega a cada pergunta.
vi.mock("../../components/anamnese/DynamicQuestion.jsx", () => ({
  DynamicQuestion: (p) => (
    <div>
      <input
        aria-label={`campo-${p.pergunta.id}`}
        value={p.resposta?.respostaTexto ?? ""}
        onChange={(e) => p.onChange({ perguntaId: p.pergunta.id, respostaTexto: e.target.value })}
      />
      {p.pergunta.tipoResposta === "catalogo_principio_ativo" ? (
        <button
          type="button"
          onClick={() =>
            p.onChange({ perguntaId: p.pergunta.id, catalogoItens: [{ id: "pa-1", nome: "Dipirona" }] })
          }
        >
          marcar substancia
        </button>
      ) : null}
      {typeof p.onVinculosChange === "function" ? (
        <>
          <button
            type="button"
            onClick={() =>
              p.onVinculosChange(
                (p.vinculosReacao || []).map((v) => ({ ...v, reacoes: [{ reacaoAdversaId: "ra-1" }] })),
              )
            }
          >
            vincular
          </button>
          <span data-testid="qtd-vinculos">{(p.vinculosReacao || []).length}</span>
          <span data-testid="qtd-reacoes">{(p.vinculosReacao || [])[0]?.reacoes?.length ?? 0}</span>
        </>
      ) : null}
    </div>
  ),
}));

const CPF = "52998224725";
const CPF_FORMATADO = "529.982.247-25";
const CODIGO = "123456";
const TEXTO = "alergia a dipirona";
const PREFIXO = "anamnese-respostas:";

const resp = (corpo, status = 200) => ({ ok: status < 400, status, json: async () => corpo });
const lookupDe = (extra = {}) => ({
  status: "PENDENTE",
  pacienteNome: "Ana",
  modelo: {
    nome: "Ficha",
    anamneseId: "a1",
    textoDeclaracao: "Declaro que li.",
    categorias: [
      {
        id: 1,
        nome: "Geral",
        perguntas: [
          { perguntaId: 10, texto: "Queixa", tipo: "texto", obrigatorio: false, alerta: false },
          { perguntaId: 41, texto: "Substancia", tipo: "catalogo_principio_ativo", obrigatorio: false, alerta: false },
          { perguntaId: 40, texto: "Reacao", tipo: "catalogo_reacao", obrigatorio: false, alerta: false },
        ],
      },
    ],
  },
  ...extra,
});

function montarFetch(lookup, { responder, recusar } = {}) {
  fetch.mockImplementation((url, opc) => {
    const u = String(url);
    if (u.includes("/lookup")) {
      const { codigo } = JSON.parse(opc.body);
      return Promise.resolve(resp(codigo ? lookup : { status: "CODIGO_NECESSARIO" }));
    }
    if (u.includes("/responder")) return Promise.resolve(responder ?? resp({}));
    if (u.includes("/recusar")) return Promise.resolve(recusar ?? resp({}));
    return Promise.resolve(resp({}));
  });
}

const renderizar = () =>
  render(
    <StrictMode>
      <AnamnesePage />
    </StrictMode>,
  );
const entrar = async (aguardar = () => screen.findByLabelText("campo-10")) => {
  await userEvent.type(screen.getByLabelText("CPF do Paciente"), CPF);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  await userEvent.type(await screen.findByLabelText("Código"), CODIGO);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  await aguardar();
};
const aguardarConfirmacao = () => screen.findByRole("button", { name: "Confirmar e assinar" });
const preencher = async () => {
  await userEvent.type(screen.getByLabelText("campo-10"), TEXTO);
  await userEvent.click(screen.getByRole("button", { name: "marcar substancia" }));
  await userEvent.click(screen.getByRole("button", { name: "vincular" }));
};
const assinarSemEnviar = async () => {
  await userEvent.click(screen.getByRole("button", { name: /Continuar para assinatura/ }));
  await userEvent.click(await screen.findByText("Aceito o termo"));
  desenharTraco();
};
const enviar = async () => {
  await assinarSemEnviar();
  await userEvent.click(screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }));
};
const chaves = () => Object.keys(window.sessionStorage);
const guardado = (id) => JSON.parse(window.sessionStorage.getItem(`${PREFIXO}${id}`));
const lerTudo = () => JSON.stringify({ ...window.sessionStorage });

describe("AnamnesePage: recarregar sem perder as respostas", () => {
  beforeEach(() => {
    prepararQuadro();
    vi.stubGlobal("fetch", vi.fn());
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    window.history.pushState({}, "", "/anamnese?clinic=sol");
    window.sessionStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    window.sessionStorage.clear();
    window.localStorage.clear();
    window.history.pushState({}, "", "/");
  });

  it("1. recarga com o mesmo preenchimentoId: texto e vinculo voltam", async () => {
    montarFetch(lookupDe({ preenchimentoId: "p1" }));
    const a = renderizar();
    await entrar();
    await preencher();
    await waitFor(() => expect(guardado("p1")?.respostas).toBeTruthy());
    a.unmount();

    renderizar();
    await entrar();
    expect(screen.getByLabelText("campo-10")).toHaveValue(TEXTO);
    expect(screen.getByTestId("qtd-vinculos")).toHaveTextContent("1");
    expect(screen.getByTestId("qtd-reacoes")).toHaveTextContent("1");
  });

  it("2. outro preenchimentoId abre em branco e apaga a chave do anterior", async () => {
    montarFetch(lookupDe({ preenchimentoId: "p1" }));
    const a = renderizar();
    await entrar();
    await preencher();
    await waitFor(() => expect(guardado("p1")).not.toBeNull());
    a.unmount();

    montarFetch(lookupDe({ preenchimentoId: "p2" }));
    renderizar();
    await entrar();
    expect(screen.getByLabelText("campo-10")).toHaveValue("");
    expect(screen.getByTestId("qtd-vinculos")).toHaveTextContent("0");
    expect(window.sessionStorage.getItem(`${PREFIXO}p1`)).toBeNull();
  });

  it("3a. envio com sucesso apaga a chave", async () => {
    montarFetch(lookupDe({ preenchimentoId: "p1" }));
    renderizar();
    await entrar();
    await preencher();
    await waitFor(() => expect(guardado("p1")).not.toBeNull());
    await enviar();
    await screen.findByText("Enviado com sucesso!");
    expect(window.sessionStorage.getItem(`${PREFIXO}p1`)).toBeNull();
  });

  it("3b. envio recusado pelo servidor mantem a chave (nao perde o preenchido)", async () => {
    montarFetch(lookupDe({ preenchimentoId: "p1" }), { responder: resp({ message: "falhou" }, 500) });
    renderizar();
    await entrar();
    await preencher();
    await enviar();
    expect(await screen.findByText("falhou")).toBeInTheDocument();
    expect(guardado("p1").respostas).toBeTruthy();
  });

  it("3c. recusa com sucesso apaga a chave", async () => {
    montarFetch(lookupDe({ preenchimentoId: "p1" }));
    renderizar();
    await entrar();
    await preencher();
    await waitFor(() => expect(guardado("p1")).not.toBeNull());
    await userEvent.click(screen.getByRole("button", { name: "Não desejo preencher" }));
    await waitFor(() => expect(fetch.mock.calls.some((c) => String(c[0]).includes("/recusar"))).toBe(true));
    await waitFor(() => expect(window.sessionStorage.getItem(`${PREFIXO}p1`)).toBeNull());
  });

  it("4. modo confirmacao nao guarda nem restaura", async () => {
    window.sessionStorage.setItem(
      `${PREFIXO}p1`,
      JSON.stringify({ respostas: { 10: { perguntaId: 10, respostaTexto: "LOCAL-ANTIGO" } }, vinculosReacao: [] }),
    );
    const antes = window.sessionStorage.getItem(`${PREFIXO}p1`);
    montarFetch(
      lookupDe({
        preenchimentoId: "p1",
        modoConfirmacao: true,
        documento: { id: "doc-1" },
        respostaExistenteCount: 1,
        respostas: [{ perguntaId: 10, respostaTexto: "do-servidor" }],
        hydrationToken: "tok",
      }),
    );
    renderizar();
    await entrar(aguardarConfirmacao);
    // a tela de confirmacao nao tem campos: a chave antiga fica intacta (nada regravado por cima)
    expect(screen.queryByDisplayValue(/LOCAL-ANTIGO/)).toBeNull();
    expect(window.sessionStorage.getItem(`${PREFIXO}p1`)).toBe(antes);
  });

  it("4b. modo confirmacao sem chave previa nao cria chave", async () => {
    montarFetch(
      lookupDe({
        preenchimentoId: "p1",
        modoConfirmacao: true,
        documento: { id: "doc-1" },
        respostaExistenteCount: 1,
        respostas: [{ perguntaId: 10, respostaTexto: "do-servidor" }],
        hydrationToken: "tok",
      }),
    );
    renderizar();
    await entrar(aguardarConfirmacao);
    expect(chaves()).toEqual([]);
  });

  it("5. so respostas e vinculos vao ao sessionStorage; nunca aceite, assinatura, codigo ou CPF", async () => {
    montarFetch(lookupDe({ preenchimentoId: "p1" }));
    renderizar();
    await entrar();
    await preencher();
    await assinarSemEnviar(); // aceite + assinatura feitos, ainda nao enviou
    expect(chaves()).toEqual([`${PREFIXO}p1`]);
    expect(Object.keys(guardado("p1")).sort()).toEqual(["respostas", "vinculosReacao"]);
    const tudo = lerTudo();
    for (const proibido of [CPF, CPF_FORMATADO, CODIGO]) expect(tudo).not.toContain(proibido);
    expect(tudo).not.toMatch(/aceite|assinatura|termoAceito|codigo|cpf/i);
    expect(window.localStorage.length).toBe(0);
  });

  it("6. sem preenchimentoId a pagina funciona e nao guarda nada", async () => {
    montarFetch(lookupDe());
    renderizar();
    await entrar();
    await preencher();
    expect(chaves()).toEqual([]);
    await enviar();
    await screen.findByText("Enviado com sucesso!");
    expect(chaves()).toEqual([]);
  });

  it.each(["getItem", "setItem", "removeItem"])("7. sessionStorage.%s lancando erro nao quebra a pagina", async (metodo) => {
    vi.spyOn(Storage.prototype, metodo).mockImplementation(() => {
      throw new Error("cota/privado");
    });
    montarFetch(lookupDe({ preenchimentoId: "p1" }));
    renderizar();
    await entrar();
    await preencher();
    expect(screen.getByLabelText("campo-10")).toHaveValue(TEXTO);
    await enviar();
    expect(await screen.findByText("Enviado com sucesso!")).toBeInTheDocument();
  });
});
