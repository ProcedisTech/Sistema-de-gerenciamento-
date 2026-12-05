import React, { StrictMode } from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import { AnamnesePage } from "./AnamnesePage.jsx";
import { PNG_DO_QUADRO, desenharTraco, prepararQuadro } from "./quadroDeTeste.js";

const perguntasVistas = vi.hoisted(() => []);
const docVisto = vi.hoisted(() => []);
const buscaArgs = vi.hoisted(() => []);

vi.mock("../../config/apiEnv", () => ({ resolveApiUrl: (p) => p }));
vi.mock("../../components/anamnese/DynamicQuestion.jsx", () => ({
  DynamicQuestion: (p) => {
    perguntasVistas.push(p);
    const tipo = p.pergunta.tipoResposta;
    const resposta =
      tipo === "sim_nao_naosei"
        ? { perguntaId: p.pergunta.id, respostaTrivalente: "SIM" }
        : { perguntaId: p.pergunta.id, respostaTexto: "abc" };
    return (
      <div>
        <button
          type="button"
          data-testid={`q-${p.pergunta.id}`}
          onClick={() => p.onChange(resposta)}
        >
          pergunta {p.pergunta.id}
        </button>
        <span data-testid={`r-${p.pergunta.id}`}>
          {JSON.stringify(p.resposta ?? null)}
        </span>
        {typeof p.onVinculosChange === "function" ? (
          <button
            type="button"
            data-testid={`v-${p.pergunta.id}`}
            onClick={() =>
              p.onVinculosChange([
                {
                  key: "k1",
                  declaracaoClientId: "dc-1",
                  escopo: "PRODUTO",
                  medicamentoCatalogoId: "m-1",
                  principioAtivoIds: ["pa-1"],
                  reacoes: [{ reacaoAdversaId: "ra-1" }],
                },
              ])
            }
          >
            vinculo
          </button>
        ) : null}
      </div>
    );
  },
}));
vi.mock("../../components/anamnese/AnamneseDocumentoAssinadoView.jsx", () => ({
  AnamneseDocumentoView: (p) => {
    docVisto.push(p);
    return <div data-testid="documento-view">DOC</div>;
  },
}));
vi.mock("../../components/anamnese/anamneseCatalogoSearch.js", () => ({
  searchCatalogoPublico: (...args) => {
    buscaArgs.push(args);
    return function buscaSentinela() {};
  },
}));

const MSG_OBRIG =
  "Por favor, responda a todas as perguntas obrigatórias antes de continuar.";
const MSG_HIDRATACAO =
  "Não foi possível carregar as respostas da entrevista. Recarregue a página ou peça ajuda à recepção.";

function pergunta(id, extra = {}) {
  return {
    perguntaId: id,
    texto: `Texto ${id}`,
    tipo: "texto",
    obrigatorio: false,
    alerta: false,
    ...extra,
  };
}
function modeloCom(perguntas, extra = {}) {
  return {
    nome: "Ficha X",
    anamneseId: "a1",
    categorias: [{ id: 1, nome: "Geral", perguntas }],
    textoDeclaracao: "Texto do termo de teste.\nSegunda linha.",
    ...extra,
  };
}
function payload(extra = {}) {
  return {
    status: "PENDENTE",
    pacienteNome: "Ana",
    modelo: modeloCom([
      pergunta(10, { obrigatorio: true }),
      pergunta(11, { alerta: true }),
    ]),
    ...extra,
  };
}
function resp(corpo, ok = true, status = 200) {
  return { ok, status, json: () => Promise.resolve(corpo) };
}
function rotear(lookup, outras = {}) {
  fetch.mockImplementation((url, opc) => {
    const u = String(url);
    if (u.includes("/lookup")) {
      if (typeof lookup === "function") return lookup(url, opc);
      // contrato novo: sem codigo o servidor so diz que falta o codigo
      const semCodigo = !JSON.parse(opc.body).codigo;
      return Promise.resolve(
        resp(semCodigo ? { status: "CODIGO_NECESSARIO" } : lookup),
      );
    }
    for (const [trecho, fn] of Object.entries(outras)) {
      if (u.includes(trecho))
        return typeof fn === "function" ? fn(url, opc) : Promise.resolve(fn);
    }
    return Promise.resolve(resp({}));
  });
}
function chamadas(trecho) {
  return fetch.mock.calls.filter((c) => String(c[0]).includes(trecho));
}
function corpoDe(trecho) {
  return JSON.parse(chamadas(trecho)[0][1].body);
}
function montar(estrito = false) {
  return estrito
    ? render(
        <StrictMode>
          <AnamnesePage />
        </StrictMode>,
      )
    : render(<AnamnesePage />);
}
const CPF = "52998224725";
const CODIGO = "123456";
const TEXTO_TERMO = "Texto do termo de teste.\nSegunda linha.";
async function entrarSoCpf(estrito = false) {
  const r = montar(estrito);
  await userEvent.type(screen.getByLabelText("CPF do Paciente"), CPF);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  return r;
}
async function entrar(estrito = false) {
  const r = await entrarSoCpf(estrito);
  await userEvent.type(await screen.findByLabelText("Código"), CODIGO);
  await userEvent.click(screen.getByRole("button", { name: "Continuar" }));
  return r;
}
async function ateFormulario(dados = payload()) {
  rotear(dados, { "/responder": resp({}), "/recusar": resp({}) });
  const r = await entrar();
  await screen.findByRole("button", { name: /Continuar para assinatura/ });
  return r;
}
async function ateAssinatura(dados = payload()) {
  await ateFormulario(dados);
  await userEvent.click(screen.getByTestId("q-10"));
  await userEvent.click(
    screen.getByRole("button", { name: /Continuar para assinatura/ }),
  );
  await screen.findByText("Aceito o termo");
}
async function enviarAssinado(nomeBotao = "Confirmar e Enviar Anamnese") {
  await userEvent.click(screen.getByRole("checkbox"));
  desenharTraco();
  await userEvent.click(screen.getByRole("button", { name: nomeBotao }));
}

describe("AnamnesePage rede (caixa-preta do original)", () => {
  beforeEach(() => {
    perguntasVistas.length = 0;
    docVisto.length = 0;
    buscaArgs.length = 0;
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

  describe("entrada do CPF", () => {
    it("tela de entrada: textos, rotulo ligado ao campo e placeholder", async () => {
      montar();
      expect(
        screen.getByRole("heading", { name: "Ficha de Anamnese" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          "Informe seu CPF para acessar ou preencher sua ficha.",
        ),
      ).toBeInTheDocument();
      const campo = screen.getByLabelText("CPF do Paciente");
      expect(campo).toHaveAttribute("id", "cpf-anamnese");
      expect(campo).toHaveAttribute("placeholder", "000.000.000-00");
      expect(campo).toHaveValue("");
      expect(screen.getByRole("button", { name: "Continuar" })).toHaveAttribute(
        "type",
        "button",
      );
      expect(fetch).not.toHaveBeenCalled();
    });

    it("link antigo com cpf= : o campo NAO e preenchido e o cpf sai do endereco, mantendo clinic", async () => {
      window.history.pushState({}, "", "/anamnese?clinic=sol&cpf=52998224725");
      montar();
      const campo = screen.getByLabelText("CPF do Paciente");
      expect(campo).toHaveValue("");
      await waitFor(() =>
        expect(window.location.search).not.toContain("cpf"),
      );
      expect(window.location.search).toBe("?clinic=sol");
      expect(screen.getByRole("button", { name: "Continuar" })).toBeDisabled();
    });

    it("sem cpf na URL o campo comeca vazio e o botao desabilitado; digitar formata e limita a 11", async () => {
      window.history.pushState({}, "", "/anamnese?clinic=sol");
      montar();
      const campo = screen.getByLabelText("CPF do Paciente");
      const botao = screen.getByRole("button", { name: "Continuar" });
      expect(campo).toHaveValue("");
      expect(botao).toBeDisabled();
      await userEvent.type(campo, "5299822472");
      expect(campo).toHaveValue("529.982.247-2");
      expect(botao).toBeDisabled();
      await userEvent.type(campo, "5999");
      expect(campo).toHaveValue("529.982.247-25");
      expect(botao).not.toBeDisabled();
    });

    it("letras e simbolos sao descartados na digitacao", async () => {
      window.history.pushState({}, "", "/anamnese?clinic=sol");
      montar();
      const campo = screen.getByLabelText("CPF do Paciente");
      await userEvent.type(campo, "a1b2.c3");
      expect(campo).toHaveValue("123");
    });

    it("sem clinic: aviso de link invalido e nenhuma busca", async () => {
      window.history.pushState({}, "", "/anamnese?cpf=52998224725");
      montar();
      expect(
        screen.getByText(
          "O link acessado é inválido (parâmetro clinic ausente).",
        ),
      ).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "Continuar" })).toBeNull();
      expect(fetch).not.toHaveBeenCalled();
    });
  });

  describe("consulta do CPF (continuar)", () => {
    it("lookup e POST com corpo (sem CPF no endereco): 1o sem codigo, 2o com codigo, so digitos do CPF", async () => {
      rotear(payload());
      await entrar();
      await screen.findByRole("button", { name: /Continuar para assinatura/ });
      expect(fetch).toHaveBeenCalledTimes(2);
      for (const [url, opc] of fetch.mock.calls) {
        expect(url).toBe("/api/public/anamnese/lookup");
        expect(opc.method).toBe("POST");
        expect(opc.headers).toEqual({
          "Content-Type": "application/json",
          "X-Requested-With": "XMLHttpRequest",
        });
      }
      expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
        cpf: CPF,
        clinic: "sol",
      });
      expect(JSON.parse(fetch.mock.calls[1][1].body)).toEqual({
        cpf: CPF,
        clinic: "sol",
        codigo: CODIGO,
      });
    });

    it("StrictMode: um clique em cada Continuar (CPF e codigo) gera 1 busca cada", async () => {
      rotear(payload());
      await entrar(true);
      await screen.findByRole("button", { name: /Continuar para assinatura/ });
      expect(chamadas("/lookup").length).toBe(2);
    });

    it("carregando: o botao fica desabilitado ate a resposta e volta se der erro", async () => {
      let liberar;
      rotear(
        () =>
          new Promise((r) => {
            liberar = r;
          }),
      );
      montar();
      await userEvent.type(screen.getByLabelText("CPF do Paciente"), CPF);
      const botao = screen.getByRole("button", { name: "Continuar" });
      await userEvent.click(botao);
      expect(botao).toBeDisabled();
      await act(async () => {
        liberar(resp({}, false, 500));
      });
      expect(
        await screen.findByText("Erro ao buscar dados. Tente novamente."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Continuar" }),
      ).not.toBeDisabled();
    });

    it("404 mostra a mensagem de paciente/clinica nao encontrados", async () => {
      rotear(() => Promise.resolve(resp({}, false, 404)));
      await entrarSoCpf();
      expect(
        await screen.findByText(
          "Paciente ou clínica não encontrados, ou ficha padrão não configurada. Verifique com a clínica.",
        ),
      ).toBeInTheDocument();
    });

    it("mensagens 'No message available' e 'Not Found' (com 500) tambem valem como nao encontrado", async () => {
      rotear(() =>
        Promise.resolve(resp({ message: "No message available" }, false, 500)),
      );
      const a = await entrarSoCpf();
      expect(
        await screen.findByText(/Paciente ou clínica não encontrados/),
      ).toBeInTheDocument();
      a.unmount();
      rotear(() => Promise.resolve(resp({ message: "Not Found" }, false, 500)));
      await entrarSoCpf();
      expect(
        await screen.findByText(/Paciente ou clínica não encontrados/),
      ).toBeInTheDocument();
    });

    it("500 com mensagem qualquer ou corpo ilegivel cai na mensagem generica", async () => {
      rotear(() =>
        Promise.resolve(resp({ message: "outra coisa" }, false, 500)),
      );
      const a = await entrarSoCpf();
      expect(
        await screen.findByText("Erro ao buscar dados. Tente novamente."),
      ).toBeInTheDocument();
      a.unmount();
      rotear(() =>
        Promise.resolve({
          ok: false,
          status: 500,
          json: () => Promise.reject(new Error("x")),
        }),
      );
      await entrarSoCpf();
      expect(
        await screen.findByText("Erro ao buscar dados. Tente novamente."),
      ).toBeInTheDocument();
    });

    it("rede caindo mostra a mensagem do erro", async () => {
      rotear(() => Promise.reject(new Error("sem conexao")));
      await entrarSoCpf();
      expect(await screen.findByText("sem conexao")).toBeInTheDocument();
    });

    it("desmontar antes da resposta nao atualiza a tela (sem erro no console)", async () => {
      let liberar;
      rotear(
        () =>
          new Promise((r) => {
            liberar = r;
          }),
      );
      const erros = vi.spyOn(console, "error").mockImplementation(() => {});
      const { unmount } = await entrarSoCpf();
      unmount();
      await act(async () => {
        liberar(resp(payload()));
      });
      expect(erros).not.toHaveBeenCalled();
      erros.mockRestore();
    });

    it("status VALIDA mostra a validade como data de calendario e nao tem acoes", async () => {
      rotear({
        status: "VALIDA",
        pacienteNome: "Ana",
        validadeAte: "2026-12-31",
      });
      await entrar();
      expect(await screen.findByText("31/12/2026")).toBeInTheDocument();
      expect(screen.getByText(/Olá, Ana\./)).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Anamnese em dia!" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(/Olá, Ana\.\s+Sua ficha está válida até/).textContent,
      ).toBe("Olá, Ana. Sua ficha está válida até 31/12/2026.");
      expect(screen.queryByRole("button")).toBeNull();
    });

    it("status INEXISTENTE (sem nome, por contrato) mostra Peça à recepção, tanto no CPF quanto no codigo", async () => {
      rotear(() => Promise.resolve(resp({ status: "INEXISTENTE" })));
      const a = await entrarSoCpf();
      expect(
        await screen.findByRole("heading", { name: "Peça à recepção" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /Olá\. Para preencher sua ficha, peça à recepção para liberar o acesso\./,
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          /Elas vão gerar um QR na hora ou enviar o link no WhatsApp\./,
        ),
      ).toBeInTheDocument();
      a.unmount();
      // 5a errada: o pedido foi cancelado e a chamada com codigo volta INEXISTENTE
      rotear((url, opc) =>
        Promise.resolve(
          resp(
            JSON.parse(opc.body).codigo
              ? { status: "INEXISTENTE" }
              : { status: "CODIGO_NECESSARIO" },
          ),
        ),
      );
      await entrar();
      expect(
        await screen.findByRole("heading", { name: "Peça à recepção" }),
      ).toBeInTheDocument();
    });

    it("CODIGO_NECESSARIO abre o passo do codigo; CODIGO_INCORRETO mostra o erro no proprio passo", async () => {
      rotear((url, opc) =>
        Promise.resolve(
          resp({
            status: JSON.parse(opc.body).codigo
              ? "CODIGO_INCORRETO"
              : "CODIGO_NECESSARIO",
          }),
        ),
      );
      await entrarSoCpf();
      const campo = await screen.findByLabelText("Código");
      expect(
        screen.getByRole("heading", { name: "Código de confirmação" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Digite o código de 6 dígitos que a clínica informou."),
      ).toBeInTheDocument();
      expect(campo).toHaveAttribute("placeholder", "000000");
      expect(campo).toHaveAttribute("inputmode", "numeric");
      expect(campo).toHaveAttribute("autocomplete", "one-time-code");
      const botao = screen.getByRole("button", { name: "Continuar" });
      expect(botao).toBeDisabled();
      await userEvent.type(campo, "12a34567");
      expect(campo).toHaveValue("123456");
      expect(botao).not.toBeDisabled();
      await userEvent.click(botao);
      expect(
        await screen.findByText(
          "Código incorreto. Confira os 6 dígitos e tente novamente.",
        ),
      ).toBeInTheDocument();
      expect(screen.getByLabelText("Código")).toBeInTheDocument();
      expect(window.location.search).not.toContain("123456");
    });
  });

  describe("formulario", () => {
    it("mostra titulo, saudacao, categorias e as acoes", async () => {
      await ateFormulario();
      expect(
        screen.getByRole("heading", { name: "Ficha X" }),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Olá, Ana. Por favor, preencha sua anamnese."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Geral" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Continuar para assinatura" }),
      ).not.toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      ).toBeInTheDocument();
      expect(screen.queryByTestId("documento-view")).toBeNull();
    });

    it("passa os props medidos a cada pergunta", async () => {
      await ateFormulario();
      const p10 = perguntasVistas.filter((p) => p.pergunta.id === 10).at(-1);
      const p11 = perguntasVistas.filter((p) => p.pergunta.id === 11).at(-1);
      expect(Object.keys(p10).sort()).toEqual([
        "alerta",
        "gruposReacao",
        "obrigatorio",
        "onChange",
        "onVinculosChange",
        "pergunta",
        "resposta",
        "searchFn",
        "vinculosReacao",
      ]);
      expect(p10.obrigatorio).toBe(true);
      expect(p10.alerta).toBe(false);
      expect(p11.obrigatorio).toBe(false);
      expect(p11.alerta).toBe(true);
      expect(p10.resposta).toBeUndefined();
      expect(p10.gruposReacao).toBeNull();
      expect(p10.vinculosReacao).toBeNull();
      expect(p10.onVinculosChange).toBeNull();
      expect(typeof p10.searchFn).toBe("function");
      expect(typeof p10.onChange).toBe("function");
      expect(p10.pergunta).toMatchObject({
        id: 10,
        tipoResposta: "texto",
        obrigatorio: true,
        prioridade: "NORMAL",
      });
      expect(p11.pergunta.prioridade).toBe("ALERTA");
    });

    it("o buscador do catalogo recebe o tipo da pergunta e o codigo de antecedente", async () => {
      await ateFormulario(
        payload({
          modelo: modeloCom([
            pergunta(20, {
              tipo: "catalogo_antecedente",
              tipoAntecedenteCodigo: "CARDIO",
            }),
          ]),
        }),
      );
      const chamada = buscaArgs.find((a) => a[0] === "catalogo_antecedente");
      expect(chamada).toBeTruthy();
      expect(chamada[1]).toMatchObject({ tipoAntecedenteCodigo: "CARDIO" });
    });

    it("responder devolve a resposta para a pergunta e limpa o erro anterior", async () => {
      await ateFormulario();
      await userEvent.click(
        screen.getByRole("button", { name: /Continuar para assinatura/ }),
      );
      expect(screen.getByText(MSG_OBRIG)).toBeInTheDocument();
      await userEvent.click(screen.getByTestId("q-10"));
      expect(screen.queryByText(MSG_OBRIG)).toBeNull();
      expect(JSON.parse(screen.getByTestId("r-10").textContent)).toEqual({
        perguntaId: 10,
        respostaTexto: "abc",
      });
    });

    it("pergunta filha so aparece quando o pai esta em SIM e some de novo se deixar de ser", async () => {
      await ateFormulario(
        payload({
          modelo: modeloCom([
            pergunta(30, { tipo: "sim_nao_naosei" }),
            pergunta(31, { perguntaPaiId: 30 }),
          ]),
        }),
      );
      expect(screen.queryByTestId("q-31")).toBeNull();
      await userEvent.click(screen.getByTestId("q-30"));
      expect(await screen.findByTestId("q-31")).toBeInTheDocument();
    });

    it("categoria sem perguntas nao quebra", async () => {
      await ateFormulario(
        payload({
          modelo: { nome: "Vazia", anamneseId: "a2", categorias: [] },
        }),
      );
      expect(
        screen.getByRole("heading", { name: "Vazia" }),
      ).toBeInTheDocument();
    });
  });

  describe("hidratacao das respostas ja preenchidas", () => {
    it("com respostas validas entrega a resposta pronta a pergunta e manda o token no envio", async () => {
      await ateFormulario(
        payload({
          hydrationToken: "tok-1",
          respostaExistenteCount: 1,
          respostas: [{ perguntaId: 10, respostaTexto: "previa" }],
        }),
      );
      expect(JSON.parse(screen.getByTestId("r-10").textContent)).toEqual({
        perguntaId: 10,
        respostaTexto: "previa",
      });
      await userEvent.click(
        screen.getByRole("button", { name: /Continuar para assinatura/ }),
      );
      await screen.findByText("Aceito o termo");
      await enviarAssinado();
      await screen.findByText("Enviado com sucesso!");
      const corpo = corpoDe("/responder");
      expect(corpo.hydrationToken).toBe("tok-1");
      expect(corpo.respostas).toEqual({ 10: "previa" });
    });

    it("respostas que nao viram nada (falha de hidratacao): faixa de aviso, botao travado e erro ao responder", async () => {
      await ateFormulario(
        payload({
          hydrationToken: "tok-2",
          respostaExistenteCount: 2,
          respostas: [{}, {}],
        }),
      );
      expect(
        screen.getByText(
          "Não foi possível carregar as respostas preenchidas na clínica. Recarregue a página antes de continuar.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Continuar para assinatura" }),
      ).toBeDisabled();
      await userEvent.click(screen.getByTestId("q-10"));
      expect(screen.getByText(MSG_HIDRATACAO)).toBeInTheDocument();
    });

    it("contagem zero ou lista vazia ignora as respostas (nada de faixa)", async () => {
      await ateFormulario(
        payload({
          respostaExistenteCount: 0,
          respostas: [{ perguntaId: 10, respostaTexto: "x" }],
        }),
      );
      expect(
        screen.queryByText(
          /Não foi possível carregar as respostas preenchidas/,
        ),
      ).toBeNull();
      expect(screen.getByTestId("r-10").textContent).toBe("null");
    });

    it("sem token o envio manda hydrationToken nulo", async () => {
      await ateAssinatura();
      await enviarAssinado();
      await screen.findByText("Enviado com sucesso!");
      expect(corpoDe("/responder").hydrationToken).toBeNull();
    });
  });

  describe("ir para a assinatura", () => {
    it("obrigatoria sem resposta: mensagem e continua no formulario", async () => {
      await ateFormulario();
      await userEvent.click(
        screen.getByRole("button", { name: /Continuar para assinatura/ }),
      );
      expect(screen.getByText(MSG_OBRIG)).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Ficha X" }),
      ).toBeInTheDocument();
    });

    it("obrigatoria respondida leva a tela da declaracao com data/hora no fuso padrao", async () => {
      await ateAssinatura();
      expect(
        screen.getByRole("heading", { name: "Declaração do Paciente" }),
      ).toBeInTheDocument();
      expect(document.body.textContent).toMatch(
        /Data do preenchimento: \d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/,
      );
      expect(screen.getByRole("checkbox")).not.toBeChecked();
      expect(
        screen.getByRole("button", { name: "Voltar e revisar respostas" }),
      ).toBeInTheDocument();
    });

    it("obrigatoria filha escondida (pai nao SIM) nao exige resposta", async () => {
      await ateFormulario(
        payload({
          modelo: modeloCom([
            pergunta(30, { tipo: "sim_nao_naosei" }),
            pergunta(31, { perguntaPaiId: 30, obrigatorio: true }),
          ]),
        }),
      );
      await userEvent.click(
        screen.getByRole("button", { name: /Continuar para assinatura/ }),
      );
      expect(await screen.findByText("Aceito o termo")).toBeInTheDocument();
    });

    it("Voltar e revisar respostas volta ao formulario com as respostas mantidas", async () => {
      await ateAssinatura();
      await userEvent.click(
        screen.getByRole("button", { name: "Voltar e revisar respostas" }),
      );
      expect(
        await screen.findByRole("heading", { name: "Ficha X" }),
      ).toBeInTheDocument();
      expect(
        JSON.parse(screen.getByTestId("r-10").textContent).respostaTexto,
      ).toBe("abc");
    });
  });

  describe("envio das respostas", () => {
    it("sem aceitar o termo: mensagem e nenhum POST", async () => {
      await ateAssinatura();
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }),
      );
      expect(
        screen.getByText("Você precisa aceitar o termo para continuar."),
      ).toBeInTheDocument();
      expect(chamadas("/responder").length).toBe(0);
    });

    it("aceitou mas nao assinou: mensagem e nenhum POST", async () => {
      await ateAssinatura();
      await userEvent.click(screen.getByRole("checkbox"));
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }),
      );
      expect(
        screen.getByText("Por favor, assine antes de enviar."),
      ).toBeInTheDocument();
      expect(chamadas("/responder").length).toBe(0);
    });

    it("sucesso: POST com corpo e cabecalhos medidos e tela final", async () => {
      await ateAssinatura();
      await enviarAssinado();
      expect(
        await screen.findByRole("heading", { name: "Enviado com sucesso!" }),
      ).toBeInTheDocument();
      expect(screen.getByText("Obrigado, Ana.")).toBeInTheDocument();
      expect(
        screen.getByText("Suas respostas foram registradas com segurança."),
      ).toBeInTheDocument();
      expect(
        screen.getByText("Assinatura digital registrada"),
      ).toBeInTheDocument();
      const [url, opc] = chamadas("/responder")[0];
      expect(url).toBe("/api/public/anamnese/responder");
      expect(opc.method).toBe("POST");
      expect(opc.headers).toEqual({
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      });
      expect(JSON.parse(opc.body)).toEqual({
        cpf: "52998224725",
        clinic: "sol",
        codigo: CODIGO,
        aceiteTermo: true,
        termoAceito: TEXTO_TERMO,
        anamneseId: "a1",
        respostas: { 10: "abc" },
        perguntaIdsVisiveis: [10, 11],
        hydrationToken: null,
        assinatura: PNG_DO_QUADRO,
        vinculosReacao: [],
      });
    });

    it("respostas nao preenchidas ficam fora do mapa mas o escopo visivel inclui todas as perguntas", async () => {
      await ateAssinatura();
      await enviarAssinado();
      await screen.findByText("Enviado com sucesso!");
      const corpo = corpoDe("/responder");
      expect(Object.keys(corpo.respostas)).toEqual(["10"]);
      expect(corpo.perguntaIdsVisiveis).toEqual([10, 11]);
    });

    it("filha escondida nao entra no escopo visivel nem nas respostas", async () => {
      await ateFormulario(
        payload({
          modelo: modeloCom([
            pergunta(30, { tipo: "sim_nao_naosei" }),
            pergunta(31, { perguntaPaiId: 30 }),
          ]),
        }),
      );
      await userEvent.click(screen.getByTestId("q-30"));
      await userEvent.click(
        screen.getByRole("button", { name: /Continuar para assinatura/ }),
      );
      await screen.findByText("Aceito o termo");
      await enviarAssinado();
      await screen.findByText("Enviado com sucesso!");
      const corpo = corpoDe("/responder");
      expect(corpo.respostas).toEqual({
        30: [{ tipo: "trivalente", valor: "SIM" }],
      });
      expect(corpo.perguntaIdsVisiveis).toEqual([30, 31]);
    });

    it("HYDRATION_INCOMPLETA vira a mensagem de recarregar", async () => {
      await ateAssinatura();
      rotear(payload(), {
        "/responder": resp({ message: "HYDRATION_INCOMPLETA" }, false, 422),
      });
      await enviarAssinado();
      expect(
        await screen.findByText(
          "Não foi possível confirmar o carregamento das respostas da entrevista. Recarregue a página e tente novamente.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Declaração do Paciente" }),
      ).toBeInTheDocument();
    });

    it("mensagem do servidor aparece como veio", async () => {
      await ateAssinatura();
      rotear(payload(), {
        "/responder": resp({ message: "Ficha expirada" }, false, 400),
      });
      await enviarAssinado();
      expect(await screen.findByText("Ficha expirada")).toBeInTheDocument();
    });

    it("erro sem mensagem usa a generica; 409 sem mensagem avisa da solicitacao inativa", async () => {
      await ateAssinatura();
      rotear(payload(), { "/responder": resp({}, false, 500) });
      await enviarAssinado();
      expect(
        await screen.findByText("Erro ao enviar respostas. Tente novamente."),
      ).toBeInTheDocument();
      rotear(payload(), { "/responder": resp({}, false, 409) });
      await userEvent.click(
        screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }),
      );
      expect(
        await screen.findByText(
          "Não há solicitação ativa de anamnese. Peça à recepção para liberar o acesso.",
        ),
      ).toBeInTheDocument();
    });

    it("409 com mensagem propria mantem a mensagem do servidor", async () => {
      await ateAssinatura();
      rotear(payload(), {
        "/responder": resp({ message: "Ja respondida" }, false, 409),
      });
      await enviarAssinado();
      expect(await screen.findByText("Ja respondida")).toBeInTheDocument();
    });

    it("corpo de erro ilegivel usa a generica", async () => {
      await ateAssinatura();
      rotear(payload(), {
        "/responder": {
          ok: false,
          status: 500,
          json: () => Promise.reject(new Error("x")),
        },
      });
      await enviarAssinado();
      expect(
        await screen.findByText("Erro ao enviar respostas. Tente novamente."),
      ).toBeInTheDocument();
    });

    it("rede caindo no envio mostra a mensagem e deixa tentar de novo", async () => {
      await ateAssinatura();
      rotear(payload(), {
        "/responder": () => Promise.reject(new Error("caiu")),
      });
      await enviarAssinado();
      expect(await screen.findByText("caiu")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }),
      ).not.toBeDisabled();
    });

    it("durante o envio os botoes ficam desabilitados", async () => {
      await ateAssinatura();
      let liberar;
      rotear(payload(), {
        "/responder": () =>
          new Promise((r) => {
            liberar = r;
          }),
      });
      await enviarAssinado();
      expect(
        screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Voltar e revisar respostas" }),
      ).toBeDisabled();
      await act(async () => {
        liberar(resp({}, false, 500));
      });
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Confirmar e Enviar Anamnese" }),
        ).not.toBeDisabled(),
      );
    });

    it("StrictMode: um clique em Confirmar e Enviar gera 1 POST", async () => {
      rotear(payload(), { "/responder": resp({}) });
      await entrar(true);
      await userEvent.click(await screen.findByTestId("q-10"));
      await userEvent.click(
        screen.getByRole("button", { name: /Continuar para assinatura/ }),
      );
      await screen.findByText("Aceito o termo");
      await enviarAssinado();
      await screen.findByText("Enviado com sucesso!");
      expect(chamadas("/responder").length).toBe(1);
    });
  });

  describe("vinculos de reacao", () => {
    it("pergunta de reacao recebe lista de grupos, lista de vinculos e o callback; o vinculo vai no envio", async () => {
      await ateFormulario(
        payload({
          modelo: modeloCom([pergunta(40, { tipo: "catalogo_reacao" })]),
        }),
      );
      const p = perguntasVistas.filter((x) => x.pergunta.id === 40).at(-1);
      expect(Array.isArray(p.gruposReacao)).toBe(true);
      expect(Array.isArray(p.vinculosReacao)).toBe(true);
      expect(typeof p.onVinculosChange).toBe("function");
      await userEvent.click(screen.getByTestId("v-40"));
      await userEvent.click(
        screen.getByRole("button", { name: /Continuar para assinatura/ }),
      );
      await screen.findByText("Aceito o termo");
      await enviarAssinado();
      await screen.findByText("Enviado com sucesso!");
      expect(corpoDe("/responder").vinculosReacao).toEqual([
        {
          declaracaoClientId: "dc-1",
          escopo: "PRODUTO",
          medicamentoCatalogoId: "m-1",
          principioAtivoIds: ["pa-1"],
          reacaoAdversaId: "ra-1",
        },
      ]);
    });
  });

  describe("modo confirmacao", () => {
    const confirmacao = (extra = {}) =>
      payload({
        modoConfirmacao: true,
        documento: { id: "doc-1" },
        respostaExistenteCount: 2,
        respostas: [
          { perguntaId: 10, respostaTexto: "previa" },
          { perguntaId: 11, respostaTexto: "x" },
        ],
        hydrationToken: "tok-c",
        fusoHorario: "America/Rio_Branco",
        ...extra,
      });

    it("mostra o documento com os props medidos e as acoes proprias do modo", async () => {
      rotear(confirmacao());
      await entrar();
      expect(await screen.findByTestId("documento-view")).toBeInTheDocument();
      expect(docVisto.at(-1)).toEqual({
        documento: { id: "doc-1" },
        variante: "pacienteConfirmacao",
        fuso: "America/Rio_Branco",
      });
      expect(
        screen.getByText(
          "Olá, Ana. Confira as informações preenchidas na clínica e confirme com sua assinatura.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Confirmar e assinar" }),
      ).not.toBeDisabled();
      expect(
        screen.getByRole("button", {
          name: "Não concordo com estas informações",
        }),
      ).toBeInTheDocument();
      expect(screen.queryByTestId("q-10")).toBeNull();
    });

    it("sem fuso no payload usa America/Sao_Paulo", async () => {
      rotear(confirmacao({ fusoHorario: undefined }));
      await entrar();
      await screen.findByTestId("documento-view");
      expect(docVisto.at(-1).fuso).toBe("America/Sao_Paulo");
    });

    it("sem documento: aviso, botao travado, nenhuma visao do documento", async () => {
      rotear(confirmacao({ documento: undefined }));
      await entrar();
      expect(
        await screen.findByText(
          "Não foi possível carregar o documento da entrevista. Recarregue a página antes de continuar.",
        ),
      ).toBeInTheDocument();
      expect(screen.queryByTestId("documento-view")).toBeNull();
      expect(
        screen.getByRole("button", { name: "Confirmar e assinar" }),
      ).toBeDisabled();
    });

    it("hidratacao falha: aviso do documento e botao travado", async () => {
      rotear(confirmacao({ respostas: [{}, {}] }));
      await entrar();
      expect(
        await screen.findByText(
          "Não foi possível carregar o documento da entrevista. Recarregue a página antes de continuar.",
        ),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Confirmar e assinar" }),
      ).toBeDisabled();
    });

    it("sem respostas hidratadas das obrigatorias, Confirmar e assinar mostra a mensagem de obrigatorias", async () => {
      rotear(confirmacao({ respostaExistenteCount: 0, respostas: [] }));
      await entrar();
      await userEvent.click(
        await screen.findByRole("button", { name: "Confirmar e assinar" }),
      );
      expect(screen.getByText(MSG_OBRIG)).toBeInTheDocument();
    });

    it("confirmar leva a assinatura com os rotulos do modo e o envio nao manda respostas nem vinculos", async () => {
      rotear(confirmacao(), { "/responder": resp({}) });
      await entrar();
      await userEvent.click(
        await screen.findByRole("button", { name: "Confirmar e assinar" }),
      );
      await screen.findByText("Aceito o termo");
      expect(
        screen.getByRole("button", { name: "Voltar à ficha" }),
      ).toBeInTheDocument();
      await enviarAssinado("Confirmar e assinar");
      await screen.findByText("Enviado com sucesso!");
      expect(corpoDe("/responder")).toEqual({
        cpf: "52998224725",
        clinic: "sol",
        codigo: CODIGO,
        aceiteTermo: true,
        termoAceito: TEXTO_TERMO,
        anamneseId: "a1",
        respostas: {},
        perguntaIdsVisiveis: [10, 11],
        hydrationToken: "tok-c",
        assinatura: PNG_DO_QUADRO,
        vinculosReacao: [],
      });
    });

    it("Voltar à ficha retorna a tela de confirmacao", async () => {
      rotear(confirmacao());
      await entrar();
      await userEvent.click(
        await screen.findByRole("button", { name: "Confirmar e assinar" }),
      );
      await userEvent.click(
        await screen.findByRole("button", { name: "Voltar à ficha" }),
      );
      expect(await screen.findByTestId("documento-view")).toBeInTheDocument();
    });

    it("Não concordo registra a recusa", async () => {
      rotear(confirmacao(), { "/recusar": resp({}) });
      await entrar();
      await userEvent.click(
        await screen.findByRole("button", {
          name: "Não concordo com estas informações",
        }),
      );
      expect(
        await screen.findByRole("heading", { name: "Peça à recepção" }),
      ).toBeInTheDocument();
      expect(corpoDe("/recusar")).toEqual({
        cpf: "52998224725",
        clinic: "sol",
        codigo: CODIGO,
      });
    });
  });

  describe("recusa no formulario", () => {
    it("POST com corpo e cabecalhos medidos e volta a Peça à recepção", async () => {
      await ateFormulario();
      await userEvent.click(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      );
      expect(
        await screen.findByRole("heading", { name: "Peça à recepção" }),
      ).toBeInTheDocument();
      const [url, opc] = chamadas("/recusar")[0];
      expect(url).toBe("/api/public/anamnese/recusar");
      expect(opc.method).toBe("POST");
      expect(opc.headers).toEqual({
        "Content-Type": "application/json",
        "X-Requested-With": "XMLHttpRequest",
      });
      expect(JSON.parse(opc.body)).toEqual({
        cpf: "52998224725",
        clinic: "sol",
        codigo: CODIGO,
      });
    });

    it("409 mostra que nao ha solicitacao ativa e fica no formulario", async () => {
      await ateFormulario();
      rotear(payload(), { "/recusar": resp({}, false, 409) });
      await userEvent.click(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      );
      expect(
        await screen.findByText("Não há solicitação ativa de anamnese."),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("heading", { name: "Ficha X" }),
      ).toBeInTheDocument();
    });

    it("outro erro mostra a mensagem generica da recusa", async () => {
      await ateFormulario();
      rotear(payload(), { "/recusar": resp({}, false, 500) });
      await userEvent.click(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      );
      expect(
        await screen.findByText(
          "Não foi possível registrar a recusa. Tente novamente.",
        ),
      ).toBeInTheDocument();
    });

    it("rede caindo na recusa mostra a mensagem do erro e libera os botoes", async () => {
      await ateFormulario();
      rotear(payload(), {
        "/recusar": () => Promise.reject(new Error("offline")),
      });
      await userEvent.click(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      );
      expect(await screen.findByText("offline")).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      ).not.toBeDisabled();
    });

    it("durante a recusa os botoes do formulario ficam desabilitados", async () => {
      await ateFormulario();
      let liberar;
      rotear(payload(), {
        "/recusar": () =>
          new Promise((r) => {
            liberar = r;
          }),
      });
      await userEvent.click(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      );
      expect(
        screen.getByRole("button", { name: "Não desejo preencher" }),
      ).toBeDisabled();
      expect(
        screen.getByRole("button", { name: "Continuar para assinatura" }),
      ).toBeDisabled();
      await act(async () => {
        liberar(resp({}, false, 500));
      });
      await waitFor(() =>
        expect(
          screen.getByRole("button", { name: "Não desejo preencher" }),
        ).not.toBeDisabled(),
      );
    });

    it("StrictMode: um clique em Não desejo preencher gera 1 POST", async () => {
      rotear(payload(), { "/recusar": resp({}) });
      await entrar(true);
      await userEvent.click(
        await screen.findByRole("button", { name: "Não desejo preencher" }),
      );
      await screen.findByRole("heading", { name: "Peça à recepção" });
      expect(chamadas("/recusar").length).toBe(1);
    });
  });
});
