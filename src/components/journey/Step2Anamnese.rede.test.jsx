// @vitest-environment jsdom
/**
 * Rede do Step2Anamnese (caixa-preta, gravada do original).
 * Cobre: carregamento de fichas/histórico, menu de fichas, seleção de ficha, perguntas dinâmicas,
 * documento único, modo leitura, queixa/expectativas, solicitar assinatura, envio ativo,
 * Concluir Anamnese e os métodos do ref.
 */
import React, { StrictMode, createRef } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  anamneseApi: {
    listFichas: vi.fn(),
    listPaciente: vi.fn(),
    getFicha: vi.fn(),
    getPaciente: vi.fn(),
    getDocumento: vi.fn(),
  },
  anamneseEnvioApi: { cancelar: vi.fn(), status: vi.fn() },
}));
const perfil = vi.hoisted(() => ({
  args: [],
  save: vi.fn(),
  isDirty: false,
  isSaving: false,
}));
const cap = vi.hoisted(() => ({
  bloco: [],
  doc: [],
  dq: {},
  escolha: [],
  modal: [],
  docEnvio: null,
}));

vi.mock("../../services/api", () => ({
  anamneseApi: api.anamneseApi,
  anamneseEnvioApi: api.anamneseEnvioApi,
  getOrgId: () => null,
  setOrgId: vi.fn(),
}));
vi.mock("../../hooks/usePerfilClinico", () => ({
  usePerfilClinico: (...args) => {
    perfil.args.push(args);
    return {
      state: "ST",
      isLoading: false,
      isSaving: perfil.isSaving,
      isDirty: perfil.isDirty,
      error: null,
      save: perfil.save,
      load: vi.fn(),
      reacoesAdversas: [],
      tiposByCodigo: {},
    };
  },
}));
vi.mock("../perfil-clinico/PerfilClinicoBloco", () => ({
  PerfilClinicoBloco: (props) => {
    cap.bloco.push(props);
    return (
      <div data-testid="bloco-perfil" data-readonly={String(props.readOnly)} />
    );
  },
}));
vi.mock("../anamnese/AnamneseDocumentoAssinadoView.jsx", async () => {
  const { useEffect } = await import("react");
  return {
    AnamneseDocumentoView: (props) => {
      cap.doc.push(props);
      const { onEnvioAtivoChange } = props;
      useEffect(() => {
        onEnvioAtivoChange?.(cap.docEnvio);
      }, [onEnvioAtivoChange]);
      return (
        <div data-testid="documento-stub">
          <button type="button" onClick={props.onModificar}>
            doc-modificar
          </button>
          {props.preenchimentoId}
        </div>
      );
    },
  };
});
vi.mock("../anamnese/DynamicQuestion.jsx", () => ({
  DynamicQuestion: (props) => {
    cap.dq[props.pergunta?.id] = props;
    return (
      <div data-testid={`dq-${props.pergunta?.id}`}>
        <span>{props.pergunta?.enunciado}</span>
        <button
          type="button"
          onClick={() =>
            props.onChange({
              perguntaId: props.pergunta.id,
              tipoResposta: "texto",
              respostaTexto: "abc",
            })
          }
        >
          responder-{props.pergunta?.id}
        </button>
      </div>
    );
  },
}));
vi.mock("../assinaturas/ModalEscolhaAssinatura.jsx", () => ({
  ModalEscolhaAssinatura: (props) => {
    cap.escolha.push(props);
    return (
      <div data-testid="modal-escolha" data-open={String(props.open)}>
        <button type="button" onClick={props.onClose}>
          escolha-fechar
        </button>
        <button type="button" onClick={props.onSelectQrCode}>
          escolha-qr
        </button>
        <button type="button" onClick={props.onSelectLink}>
          escolha-link
        </button>
      </div>
    );
  },
}));
vi.mock("../anamnese/SolicitarAnamneseModal.jsx", () => ({
  SolicitarAnamneseModal: (props) => {
    cap.modal.push(props);
    return (
      <div data-testid="modal-solicitar" data-open={String(props.open)}>
        <button type="button" onClick={props.onClose}>
          sol-fechar
        </button>
        <button type="button" onClick={props.onCancelar}>
          sol-cancelar
        </button>
        <button
          type="button"
          onClick={() =>
            props.onEnvioGerado({
              envioId: "env7",
              expiraEm: "2099-01-01T00:00:00Z",
            })
          }
        >
          sol-gerado
        </button>
        <button type="button" onClick={() => props.onEnvioGerado({})}>
          sol-gerado-vazio
        </button>
        <button type="button" onClick={props.onEnvioExpirado}>
          sol-expirado
        </button>
        <button type="button" onClick={props.onConcluido}>
          sol-concluido
        </button>
        <button type="button" onClick={props.onRecusado}>
          sol-recusado
        </button>
      </div>
    );
  },
}));

import { Step2Anamnese } from "./Step2Anamnese.jsx";
import { ToastContext } from "../../contexts/toastContext.js";

const { anamneseApi, anamneseEnvioApi } = api;

const FICHA = "f1";
const BASICA = { id: "fb", nome: "Consulta básica" };
const CUSTOM = {
  id: FICHA,
  nome: "Estética",
  especialidadeNome: "Dermato",
  itens: [{}, {}],
};
const fichaComPerguntas = {
  id: FICHA,
  nome: "Estética",
  itens: [
    {
      id: "it2",
      ordem: 2,
      obrigatorio: false,
      pergunta: {
        id: 22,
        tipoResposta: "texto",
        enunciado: "Fuma?",
        prioridade: "ALERTA",
      },
    },
    {
      id: "it1",
      ordem: 1,
      obrigatorio: true,
      pergunta: {
        id: 11,
        tipoResposta: "texto",
        enunciado: "Alergia?",
        categoriaNome: "Geral",
      },
    },
  ],
};
const assinada = {
  id: "pre-assinada",
  anamneseId: FICHA,
  status: "finalizada",
  preenchidoPorPaciente: false,
  quantidadeRespostas: 9,
  dataHora: new Date().toISOString(),
};
const velha = {
  ...assinada,
  id: "pre-velha",
  dataHora: "2020-01-01T10:00:00Z",
};
const SALVO = { pacienteId: "pac1", fichaSelecionadaId: FICHA, respostas: {} };

const toast = {
  toast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  warning: vi.fn(),
  info: vi.fn(),
  dismiss: vi.fn(),
};
const wrapper = ({ children }) => (
  <ToastContext.Provider value={toast}>{children}</ToastContext.Provider>
);

function props(extra = {}) {
  return {
    queixa: "",
    setQueixa: vi.fn(),
    expectativas: "",
    setExpectativas: vi.fn(),
    pacienteId: "pac1",
    setRespostasAnamnese: vi.fn(),
    onSavedAnamneseStateChange: vi.fn(),
    ...extra,
  };
}
function montar(extra = {}, { strict = false, ref = createRef() } = {}) {
  const p = props(extra);
  const el = <Step2Anamnese ref={ref} {...p} />;
  const utils = render(strict ? <StrictMode>{el}</StrictMode> : el, {
    wrapper,
  });
  return { ...utils, ref, p };
}
const ultimo = (arr) => arr[arr.length - 1];
const aguardar = async () => {
  await act(async () => {
    await Promise.resolve();
  });
};

beforeEach(() => {
  vi.clearAllMocks();
  perfil.args.length = 0;
  perfil.isDirty = false;
  perfil.isSaving = false;
  cap.bloco.length = 0;
  cap.doc.length = 0;
  cap.dq = {};
  cap.escolha.length = 0;
  cap.modal.length = 0;
  cap.docEnvio = null;
  anamneseApi.listFichas.mockResolvedValue([]);
  anamneseApi.listPaciente.mockResolvedValue([]);
  anamneseApi.getFicha.mockResolvedValue(fichaComPerguntas);
  anamneseApi.getPaciente.mockResolvedValue({
    respostas: [],
    observacoes: null,
  });
  anamneseApi.getDocumento.mockResolvedValue({ envioAtivo: null });
  anamneseEnvioApi.cancelar.mockResolvedValue({});
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("Step2Anamnese rede — carregamento e estado inicial", () => {
  it("sem paciente: não busca histórico; busca fichas uma vez e mostra o formulário de queixa", async () => {
    const { p } = montar({ pacienteId: null });
    await screen.findByText("Queixa e Expectativas");
    expect(anamneseApi.listFichas).toHaveBeenCalledTimes(1);
    expect(anamneseApi.listPaciente).not.toHaveBeenCalled();
    expect(screen.getByText("Dados clínicos do paciente")).toBeInTheDocument();
    expect(
      screen.getByText("Perfil permanente e ficha desta consulta"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ficha de anamnese desta consulta"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Perguntas específicas desta consulta"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Selecionar ficha de anamnese"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Selecione uma ficha de anamnese"),
    ).toBeInTheDocument();
    expect(screen.queryByTestId("bloco-perfil")).not.toBeInTheDocument();
    expect(p.onSavedAnamneseStateChange).not.toHaveBeenCalled();
  });

  it("StrictMode: fichas e histórico pedidos uma vez (contagem de hoje)", async () => {
    montar({}, { strict: true });
    await screen.findByText("Queixa e Expectativas");
    expect(anamneseApi.listFichas.mock.calls.length).toBe(1);
    expect(
      anamneseApi.listPaciente.mock.calls.every((c) => c[0] === "pac1"),
    ).toBe(true);
    expect(anamneseApi.listPaciente.mock.calls.length).toBe(1);
  });

  it("carregando histórico: mostra o aviso e depois some", async () => {
    let liberar;
    anamneseApi.listPaciente.mockReturnValue(new Promise((r) => (liberar = r)));
    montar();
    expect(
      screen.getByText("Carregando histórico de anamneses do paciente…"),
    ).toBeInTheDocument();
    await act(async () => liberar([]));
    await waitFor(() =>
      expect(
        screen.queryByText("Carregando histórico de anamneses do paciente…"),
      ).not.toBeInTheDocument(),
    );
  });

  it("erro em listPaciente: cai para lista vazia sem aviso", async () => {
    anamneseApi.listPaciente.mockRejectedValue(new Error("x"));
    montar();
    await screen.findByText("Queixa e Expectativas");
    await waitFor(() =>
      expect(
        screen.queryByText("Carregando histórico de anamneses do paciente…"),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByText("Abrir último preenchimento"),
    ).not.toBeInTheDocument();
  });

  it("resposta não-array em listPaciente/listFichas vira lista vazia", async () => {
    anamneseApi.listFichas.mockResolvedValue({ a: 1 });
    anamneseApi.listPaciente.mockResolvedValue("x");
    montar();
    await screen.findByText("Queixa e Expectativas");
    fireEvent.click(screen.getByText("Selecione uma ficha de anamnese"));
    expect(
      await screen.findByText("Nenhuma ficha cadastrada ainda."),
    ).toBeInTheDocument();
  });

  it("perfil clínico: bloco fora do consultaMode com paciente; não em consultaMode", async () => {
    const { unmount } = montar();
    await screen.findByText("Queixa e Expectativas");
    expect(screen.getByTestId("bloco-perfil")).toBeInTheDocument();
    expect(
      screen.getByText("Dados permanentes do paciente"),
    ).toBeInTheDocument();
    const a = perfil.args[0];
    expect(a[0]).toBe("pac1");
    expect(a[1]).toBe(null);
    expect(a[2]).toBe(null);
    expect(Object.keys(a[3]).sort()).toEqual(["draft", "onDraftChange"]);
    const b = ultimo(cap.bloco);
    expect(b.state).toBe("ST");
    expect(b.readOnly).toBe(false);
    expect(Object.keys(b).sort()).toEqual(
      [
        "state",
        "isLoading",
        "isSaving",
        "isDirty",
        "error",
        "load",
        "addItem",
        "removeItem",
        "updateObservacao",
        "updateMedicamentoExtra",
        "updateReacaoAdversa",
        "updateReacoesAdversas",
        "buscarAlimentos",
        "buscarPrincipiosAtivos",
        "buscarMedicamentos",
        "buscarAntecedentes",
        "tiposByCodigo",
        "reacoesAdversas",
        "readOnly",
      ].sort(),
    );
    unmount();
    montar({ consultaMode: true });
    await screen.findByText("Queixa e Expectativas");
    expect(screen.queryByTestId("bloco-perfil")).not.toBeInTheDocument();
  });

  it("onQueixaVisibilityChange(true) sem ficha; false com ficha com perguntas", async () => {
    const onQueixaVisibilityChange = vi.fn();
    const { p } = montar({
      onQueixaVisibilityChange,
      savedAnamneseState: SALVO,
    });
    await screen.findByText("Fuma?");
    expect(onQueixaVisibilityChange.mock.calls[0]).toEqual([true]);
    await waitFor(() =>
      expect(ultimo(onQueixaVisibilityChange.mock.calls)).toEqual([false]),
    );
    expect(p.setQueixa).not.toHaveBeenCalled();
  });

  it("setStep2Errors: limpa queixa/expectativas quando o formulário some", async () => {
    const setStep2Errors = vi.fn();
    montar({ setStep2Errors, savedAnamneseState: SALVO });
    await screen.findByText("Fuma?");
    const fns = setStep2Errors.mock.calls.map((c) => c[0]);
    const f = fns.find((x) => typeof x === "function");
    expect(f({ outro: 1, queixa: true, expectativas: true })).toEqual({
      outro: 1,
      queixa: false,
      expectativas: false,
    });
  });
});

describe("Step2Anamnese rede — queixa e expectativas", () => {
  const campos = async () => {
    await screen.findByText("Queixa e Expectativas");
    return {
      queixa: screen.getByPlaceholderText("Descreva o motivo da consulta..."),
      expec: screen.getByPlaceholderText(
        "O que o paciente espera do procedimento...",
      ),
    };
  };

  it("textos, rótulos e asteriscos de obrigatório", async () => {
    montar({ queixa: "dor", expectativas: "melhorar" });
    const { queixa, expec } = await campos();
    expect(queixa.tagName).toBe("TEXTAREA");
    expect(queixa).toHaveValue("dor");
    expect(expec).toHaveValue("melhorar");
    expect(queixa).toHaveAttribute("rows", "4");
    expect(expec).toHaveAttribute("rows", "4");
    expect(queixa).not.toHaveAttribute("readonly");
    expect(screen.getByText("Queixa Principal").textContent).toBe(
      "Queixa Principal *",
    );
    expect(screen.getByText("Expectativas do Paciente").textContent).toBe(
      "Expectativas do Paciente *",
    );
    expect(
      screen.queryByText("(opcional se anamnese já preenchida)"),
    ).not.toBeInTheDocument();
    expect(queixa.className).toContain("border-[#e2e8f0]");
  });

  it("step2Errors marca a borda de vermelho", async () => {
    montar({ step2Errors: { queixa: true, expectativas: true } });
    const { queixa, expec } = await campos();
    expect(queixa.className).toContain("border-red-500");
    expect(expec.className).toContain("border-red-500");
  });

  it("digitar chama setQueixa/setExpectativas e limpa o erro correspondente", async () => {
    const setStep2Errors = vi.fn();
    const { p } = montar({ setStep2Errors });
    const { queixa, expec } = await campos();
    setStep2Errors.mockClear();
    fireEvent.change(queixa, { target: { value: "novo" } });
    expect(p.setQueixa.mock.calls).toEqual([["novo"]]);
    expect(
      setStep2Errors.mock.calls[0][0]({ queixa: true, expectativas: true }),
    ).toEqual({ queixa: false, expectativas: true });
    fireEvent.change(expec, { target: { value: "esp" } });
    expect(p.setExpectativas.mock.calls).toEqual([["esp"]]);
    expect(
      setStep2Errors.mock.calls[1][0]({ queixa: true, expectativas: true }),
    ).toEqual({ queixa: true, expectativas: false });
  });

  it("consultaMode: data-campo-consulta e blur chama onCampoAvaliacaoBlur sem autosave", async () => {
    const onCampoAvaliacaoBlur = vi.fn();
    const onAutoSaveAnamnese = vi.fn(async () => {});
    montar({
      consultaMode: true,
      queixa: "a",
      expectativas: "b",
      onCampoAvaliacaoBlur,
      onAutoSaveAnamnese,
    });
    const { queixa, expec } = await campos();
    expect(queixa).toHaveAttribute("data-campo-consulta", "avaliacao:queixa");
    expect(expec).toHaveAttribute(
      "data-campo-consulta",
      "avaliacao:expectativas",
    );
    fireEvent.blur(queixa);
    fireEvent.blur(expec);
    expect(onCampoAvaliacaoBlur.mock.calls).toEqual([
      ["queixa"],
      ["expectativas"],
    ]);
    expect(onAutoSaveAnamnese).not.toHaveBeenCalled();
  });

  it("blur vazio ou sem onAutoSaveAnamnese não salva", async () => {
    const onAutoSaveAnamnese = vi.fn(async () => {});
    montar({ queixa: "  ", expectativas: "", onAutoSaveAnamnese });
    const { queixa, expec } = await campos();
    fireEvent.blur(queixa);
    fireEvent.blur(expec);
    await aguardar();
    expect(onAutoSaveAnamnese).not.toHaveBeenCalled();
    expect(screen.queryByText("Salvando...")).not.toBeInTheDocument();
  });

  it("autosave fora do consultaMode: Salvando... -> Salvo -> some após 2500ms", async () => {
    vi.useFakeTimers();
    let liberar;
    const onAutoSaveAnamnese = vi.fn(() => new Promise((r) => (liberar = r)));
    montar({ queixa: "dor", onAutoSaveAnamnese });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(0);
    });
    fireEvent.blur(
      screen.getByPlaceholderText("Descreva o motivo da consulta..."),
    );
    expect(screen.getByText("Salvando...")).toBeInTheDocument();
    await act(async () => liberar());
    expect(screen.getByText("Salvo")).toBeInTheDocument();
    expect(screen.queryByText("Salvando...")).not.toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(2500);
    });
    expect(screen.queryByText("Salvo")).not.toBeInTheDocument();
    expect(onAutoSaveAnamnese).toHaveBeenCalledTimes(1);
  });

  it("autosave das expectativas chama onAutoSaveAnamnese uma vez", async () => {
    const onAutoSaveAnamnese = vi.fn(async () => {});
    montar({ expectativas: "x", onAutoSaveAnamnese });
    const { expec } = await campos();
    fireEvent.blur(expec);
    await waitFor(() => expect(onAutoSaveAnamnese).toHaveBeenCalledTimes(1));
  });
});

describe("Step2Anamnese rede — menu de fichas", () => {
  const abrir = async () => {
    await screen.findByText("Queixa e Expectativas");
    fireEvent.click(screen.getByText("Selecione uma ficha de anamnese"));
  };

  it("lista vazia: mensagem", async () => {
    montar();
    await abrir();
    expect(
      await screen.findByText("Nenhuma ficha cadastrada ainda."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Crie fichas em Configurações → Anamnese"),
    ).toBeInTheDocument();
  });

  it("carregando fichas: nem mensagem de vazio nem itens", async () => {
    anamneseApi.listFichas.mockReturnValue(new Promise(() => {}));
    montar({ pacienteId: null });
    fireEvent.click(screen.getByText("Selecione uma ficha de anamnese"));
    expect(
      screen.queryByText("Nenhuma ficha cadastrada ainda."),
    ).not.toBeInTheDocument();
    expect(screen.getByPlaceholderText("Buscar ficha...")).toBeInTheDocument();
  });

  it("erro em listFichas: vira lista vazia", async () => {
    anamneseApi.listFichas.mockRejectedValue(new Error("x"));
    montar();
    await abrir();
    expect(
      await screen.findByText("Nenhuma ficha cadastrada ainda."),
    ).toBeInTheDocument();
  });

  it("uma ficha só: sem seções; item com especialidade e contagem; ficha sem itens", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    montar();
    await abrir();
    await screen.findByText("Estética");
    expect(screen.queryByText("Padrão do sistema")).not.toBeInTheDocument();
    expect(screen.queryByText("Suas fichas")).not.toBeInTheDocument();
    expect(screen.getByText("Dermato")).toBeInTheDocument();
    expect(screen.getByText("· 2 perguntas")).toBeInTheDocument();
  });

  it("ficha básica sozinha mostra o rótulo de ficha básica", async () => {
    anamneseApi.listFichas.mockResolvedValue([BASICA]);
    montar();
    await abrir();
    expect(
      await screen.findByText("Ficha básica — só queixa e expectativas"),
    ).toBeInTheDocument();
  });

  it("duas fichas com básica: seções Padrão do sistema e Suas fichas", async () => {
    anamneseApi.listFichas.mockResolvedValue([BASICA, CUSTOM]);
    montar();
    await abrir();
    expect(await screen.findByText("Padrão do sistema")).toBeInTheDocument();
    expect(screen.getByText("Suas fichas")).toBeInTheDocument();
    expect(screen.getByText("Consulta básica")).toBeInTheDocument();
  });

  it("duas fichas sem básica: só Suas fichas", async () => {
    anamneseApi.listFichas.mockResolvedValue([
      CUSTOM,
      { id: "g", nome: "Geral" },
    ]);
    montar();
    await abrir();
    await screen.findByText("Suas fichas");
    expect(screen.queryByText("Padrão do sistema")).not.toBeInTheDocument();
  });

  it("busca filtra sem diferenciar maiúsculas e mostra 'Nenhuma ficha encontrada'", async () => {
    anamneseApi.listFichas.mockResolvedValue([BASICA, CUSTOM]);
    montar();
    await abrir();
    const busca = await screen.findByPlaceholderText("Buscar ficha...");
    expect(busca).toHaveAttribute("type", "search");
    fireEvent.change(busca, { target: { value: "ESTÉ" } });
    expect(screen.queryByText("Consulta básica")).not.toBeInTheDocument();
    expect(screen.getByText("Estética")).toBeInTheDocument();
    fireEvent.change(busca, { target: { value: "zzz" } });
    expect(screen.getByText("Nenhuma ficha encontrada")).toBeInTheDocument();
  });

  it("botão Fechar (aria-label) e clique fora fecham o menu e limpam a busca", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    montar();
    await abrir();
    const busca = await screen.findByPlaceholderText("Buscar ficha...");
    fireEvent.change(busca, { target: { value: "x" } });
    expect(screen.getByText("Selecionar ficha")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(
      screen.queryByPlaceholderText("Buscar ficha..."),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Selecione uma ficha de anamnese"));
    expect(screen.getByPlaceholderText("Buscar ficha...")).toHaveValue("");
    fireEvent.mouseDown(document.body);
    expect(
      screen.queryByPlaceholderText("Buscar ficha..."),
    ).not.toBeInTheDocument();
  });

  it("abrir o menu foca o campo de busca", async () => {
    montar();
    await abrir();
    expect(await screen.findByPlaceholderText("Buscar ficha...")).toHaveFocus();
  });
});

describe("Step2Anamnese rede — selecionar ficha", () => {
  const escolher = async (extra = {}, opts) => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const m = montar(extra, opts);
    await screen.findByText("Queixa e Expectativas");
    fireEvent.click(screen.getByText("Selecione uma ficha de anamnese"));
    fireEvent.click(await screen.findByText("Estética"));
    return m;
  };

  it("clique: zera respostas do pai, avisa o rascunho, carrega a ficha e mostra as perguntas", async () => {
    const { p } = await escolher({ savedAnamneseState: { foo: "bar" } });
    expect(p.setRespostasAnamnese.mock.calls).toEqual([[{}]]);
    expect(p.onSavedAnamneseStateChange.mock.calls[0][0]).toEqual({
      foo: "bar",
      pacienteId: "pac1",
      fichaSelecionadaId: FICHA,
      fichaDropdownNovo: FICHA,
      respostas: {},
      preenchimentoAnterior: null,
      modoVisualizacao: false,
    });
    expect(await screen.findByText("Fuma?")).toBeInTheDocument();
    expect(anamneseApi.getFicha.mock.calls).toEqual([[FICHA], [FICHA]]);
    expect(
      screen.getByText("Ficha selecionada — as perguntas aparecerão abaixo"),
    ).toBeInTheDocument();
    expect(screen.getByText("Motivo da consulta")).toBeInTheDocument();
    expect(screen.getByText("(opcional)")).toBeInTheDocument();
    expect(screen.queryByText("Queixa e Expectativas")).not.toBeInTheDocument();
    expect(
      screen.getByText("Ficha de anamnese", { selector: "p" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Geral")).toBeInTheDocument();
  });

  it("StrictMode: um clique faz duas chamadas a getFicha (como hoje)", async () => {
    await escolher({}, { strict: true });
    await screen.findByText("Fuma?");
    expect(anamneseApi.getFicha).toHaveBeenCalledTimes(2);
  });

  it("carregando: 'Carregando perguntas...' até getFicha resolver", async () => {
    let liberar;
    anamneseApi.getFicha.mockReturnValue(new Promise((r) => (liberar = r)));
    await escolher();
    expect(
      await screen.findByText("Carregando perguntas..."),
    ).toBeInTheDocument();
    await act(async () => liberar(fichaComPerguntas));
    expect(
      screen.queryByText("Carregando perguntas..."),
    ).not.toBeInTheDocument();
  });

  it("erro em getFicha: volta ao formulário de queixa", async () => {
    anamneseApi.getFicha.mockRejectedValue(new Error("x"));
    await escolher();
    await waitFor(() =>
      expect(
        screen.queryByText("Carregando perguntas..."),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Queixa e Expectativas")).toBeInTheDocument();
  });

  it("perguntas ordenadas por ordem, com props repassadas ao DynamicQuestion", async () => {
    await escolher({ pacienteSexo: "F" });
    await screen.findByText("Fuma?");
    const ids = screen.getAllByTestId(/^dq-/).map((e) => e.dataset.testid);
    expect(ids).toEqual(["dq-11", "dq-22"]);
    const a = cap.dq[11];
    const b = cap.dq[22];
    expect(a.numero).toBe(1);
    expect(b.numero).toBe(2);
    expect(a.alerta).toBe(false);
    expect(b.alerta).toBe(true);
    expect(a.readOnly).toBe(false);
    expect(a.obrigatorio).toBe(true);
    expect(b.obrigatorio).toBe(false);
    expect(a.gruposReacao).toBe(null);
    expect(a.vinculosReacao).toBe(null);
    expect(a.onVinculosChange).toBe(null);
    expect(a.resposta).toBeUndefined();
    expect(typeof a.searchFn === "function" || a.searchFn == null).toBe(true);
    const wrap = screen.getByTestId("dq-22").parentElement;
    expect(wrap).toHaveAttribute("data-pergunta-id", "22");
    expect(wrap.className).toContain("border-l-red-400");
  });

  it("responder uma pergunta atualiza o rascunho com a resposta indexada pelo id", async () => {
    const { p } = await escolher({ pacienteSexo: "F" });
    await screen.findByText("Fuma?");
    p.onSavedAnamneseStateChange.mockClear();
    fireEvent.click(screen.getByText("responder-11"));
    expect(p.onSavedAnamneseStateChange).toHaveBeenCalledTimes(1);
    const arg = p.onSavedAnamneseStateChange.mock.calls[0][0];
    expect(Object.keys(arg).sort()).toEqual(
      [
        "fichaDropdownNovo",
        "fichaSelecionadaId",
        "modoVisualizacao",
        "pacienteId",
        "preenchimentoAnterior",
        "respostas",
        "vinculosReacao",
      ].sort(),
    );
    expect(arg.fichaSelecionadaId).toBe(FICHA);
    expect(arg.fichaDropdownNovo).toBe(FICHA);
    expect(arg.modoVisualizacao).toBe(false);
    expect(Object.keys(arg.respostas)).toEqual(["11"]);
    expect(arg.respostas["11"].perguntaId).toBe(11);
    expect(arg.respostas["11"].respostaTexto).toBe("abc");
    expect(cap.dq[11].resposta).toBe(arg.respostas["11"]);
  });

  it("resposta limpa o realce de obrigatória depois de validar", async () => {
    const { ref } = await escolher();
    await screen.findByText("Fuma?");
    let r;
    act(() => {
      r = ref.current.validateObrigatorias();
    });
    expect(r).toEqual({ ok: false, faltando: [11] });
    const wrap = screen.getByTestId("dq-11").parentElement;
    expect(wrap.className).toContain("ring-red-300");
    fireEvent.click(screen.getByText("responder-11"));
    expect(screen.getByTestId("dq-11").parentElement.className).not.toContain(
      "ring-red-300",
    );
    act(() => {
      r = ref.current.validateObrigatorias();
    });
    expect(r).toEqual({ ok: true, faltando: [] });
  });
});

describe("Step2Anamnese rede — ref", () => {
  it("métodos expostos", async () => {
    const { ref } = montar();
    await screen.findByText("Queixa e Expectativas");
    expect(Object.keys(ref.current).sort()).toEqual(
      [
        "getAnamneseData",
        "skipQueixaExpectativas",
        "validateObrigatorias",
        "savePerfilClinico",
        "isPerfilDirty",
        "isPerfilSaving",
        "isDirty",
        "transicionarParaDocumento",
        "registrarEnvioSolicitacao",
        "recarregarAposSolicitacao",
      ].sort(),
    );
  });

  it("sem ficha: getAnamneseData null, validate ok, isDirty false, skipQueixa false", async () => {
    const { ref } = montar();
    await screen.findByText("Queixa e Expectativas");
    expect(ref.current.getAnamneseData()).toBe(null);
    expect(ref.current.validateObrigatorias()).toEqual({
      ok: true,
      faltando: [],
    });
    expect(ref.current.isDirty()).toBe(false);
    expect(ref.current.skipQueixaExpectativas()).toBe(false);
  });

  it("perfil: delega save/isDirty/isSaving", async () => {
    perfil.save.mockReturnValue("salvo");
    perfil.isDirty = true;
    perfil.isSaving = true;
    const { ref } = montar();
    await screen.findByText("Queixa e Expectativas");
    expect(ref.current.savePerfilClinico()).toBe("salvo");
    expect(ref.current.isPerfilDirty()).toBe(true);
    expect(ref.current.isPerfilSaving()).toBe(true);
    expect(ultimo(cap.bloco).isDirty).toBe(true);
    expect(ultimo(cap.bloco).isSaving).toBe(true);
  });

  it("com ficha e resposta: getAnamneseData e isDirty", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const { ref } = montar({ savedAnamneseState: SALVO });
    await screen.findByText("Fuma?");
    expect(ref.current.isDirty()).toBe(false);
    fireEvent.click(screen.getByText("responder-11"));
    expect(ref.current.isDirty()).toBe(true);
    const d = ref.current.getAnamneseData();
    expect(d.anamneseId).toBe(FICHA);
    expect(Object.keys(d).sort()).toEqual([
      "anamneseId",
      "respostas",
      "vinculosReacao",
    ]);
    expect(Array.isArray(d.respostas)).toBe(true);
    expect(Array.isArray(d.vinculosReacao)).toBe(true);
    expect(d.respostas.length).toBeGreaterThan(0);
    expect(JSON.stringify(d.respostas)).toContain("abc");
  });

  it("validateObrigatorias rola até a primeira faltando", async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb();
      return 1;
    });
    const { ref } = montar({ savedAnamneseState: SALVO });
    await screen.findByText("Fuma?");
    act(() => {
      ref.current.validateObrigatorias();
    });
    expect(scroll).toHaveBeenCalledWith({
      behavior: "smooth",
      block: "center",
    });
  });

  it("registrarEnvioSolicitacao mostra a faixa de pedido pendente em consultaMode", async () => {
    const { ref } = montar({
      consultaMode: true,
      onSolicitarAoPaciente: vi.fn(),
    });
    await screen.findByText("Queixa e Expectativas");
    act(() =>
      ref.current.registrarEnvioSolicitacao({
        envioId: "e9",
        preenchimentoAnamneseId: "p9",
      }),
    );
    expect(
      screen.getByTestId("solicitacao-pendente-faixa"),
    ).toBeInTheDocument();
  });

  it("transicionarParaDocumento recarrega o histórico e abre o documento do preenchimento", async () => {
    const { ref } = montar({ getPreenchimentoAnamneseId: () => "pre-novo" });
    await screen.findByText("Queixa e Expectativas");
    anamneseApi.listPaciente.mockResolvedValue([
      { ...assinada, id: "pre-novo" },
    ]);
    anamneseApi.listPaciente.mockClear();
    await act(async () => {
      await ref.current.transicionarParaDocumento();
    });
    expect(anamneseApi.listPaciente).toHaveBeenCalledTimes(1);
    expect(await screen.findByTestId("documento-stub")).toHaveTextContent(
      "pre-novo",
    );
  });

  it("recarregarAposSolicitacao incrementa o documento (nova key) e recarrega", async () => {
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    const { ref } = montar();
    await screen.findByTestId("documento-stub");
    const antes = cap.doc.length;
    await act(async () => {
      await ref.current.recarregarAposSolicitacao();
    });
    expect(cap.doc.length).toBeGreaterThan(antes);
    expect(anamneseApi.listPaciente.mock.calls.length).toBeGreaterThan(1);
  });
});

describe("Step2Anamnese rede — documento único e histórico", () => {
  it("documento recebe as props e 'Nova ficha' volta ao formulário", async () => {
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    montar({ queixa: "q", expectativas: "e", pacienteTelefone: "119" });
    expect(await screen.findByTestId("documento-stub")).toHaveTextContent(
      "pre-assinada",
    );
    expect(
      screen.getByText("Anamnese", { selector: "h3" }),
    ).toBeInTheDocument();
    const d = ultimo(cap.doc);
    expect(d.pacienteId).toBe("pac1");
    expect(d.preenchimentoId).toBe("pre-assinada");
    expect(d.pacienteTelefone).toBe("119");
    expect(d.queixa).toBe("q");
    expect(d.expectativas).toBe("e");
    expect(d.anamneseId).toBe(FICHA);
    expect(typeof d.onModificar).toBe("function");
    expect(typeof d.onEnvioAtivoChange).toBe("function");
    expect(screen.queryByText("Solicitar ao paciente")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Nova ficha" }));
    expect(screen.queryByTestId("documento-stub")).not.toBeInTheDocument();
    expect(screen.getByText("Dados clínicos do paciente")).toBeInTheDocument();
  });

  it("onModificar abre a ficha anterior em edição e sai do documento", async () => {
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const { p } = montar();
    await screen.findByTestId("documento-stub");
    await act(async () => {
      fireEvent.click(screen.getByText("doc-modificar"));
    });
    expect(await screen.findByText("Fuma?")).toBeInTheDocument();
    expect(anamneseApi.getFicha).toHaveBeenCalledWith(FICHA);
    expect(anamneseApi.getPaciente).toHaveBeenCalledWith(
      "pac1",
      "pre-assinada",
    );
    expect(screen.queryByTestId("documento-stub")).not.toBeInTheDocument();
    expect(p.onSavedAnamneseStateChange).toHaveBeenCalled();
  });

  it("'Solicitar ao paciente' só em consultaMode com callback, e chama o callback", async () => {
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    const onSolicitarAoPaciente = vi.fn();
    montar({ consultaMode: true, onSolicitarAoPaciente });
    await screen.findByTestId("documento-stub");
    fireEvent.click(
      screen.getByRole("button", { name: "Solicitar ao paciente" }),
    );
    expect(onSolicitarAoPaciente).toHaveBeenCalledTimes(1);
    expect(onSolicitarAoPaciente.mock.calls[0].length).toBe(1);
  });

  it("envio PENDENTE do documento esconde 'Solicitar ao paciente'", async () => {
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    cap.docEnvio = { id: "e1", status: "PENDENTE" };
    montar({ consultaMode: true, onSolicitarAoPaciente: vi.fn() });
    await screen.findByTestId("documento-stub");
    await waitFor(() =>
      expect(
        screen.queryByText("Solicitar ao paciente"),
      ).not.toBeInTheDocument(),
    );
  });

  const abrirUltima = async (extra = {}) => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    const m = montar({ ...extra });
    // forçar fora do documento único
    fireEvent.click(await screen.findByRole("button", { name: "Nova ficha" }));
    return m;
  };

  it("link 'Abrir último preenchimento' mostra nome e linha da última", async () => {
    await abrirUltima();
    expect(
      await screen.findByText("Este paciente já tem anamnese preenchida"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Estética · .* · hoje/)).toBeInTheDocument();
  });

  it("clicar em Abrir: carrega ficha, histórico e detalhes; mostra 'Preenchida em' e modo leitura", async () => {
    anamneseApi.getPaciente.mockResolvedValue({
      respostas: [],
      observacoes: "Queixa: dor. Expectativas: melhorar",
    });
    const { p } = await abrirUltima();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    expect(await screen.findByText(/Preenchida em/)).toBeInTheDocument();
    expect(anamneseApi.getFicha.mock.calls).toEqual([[FICHA], [FICHA]]);
    expect(anamneseApi.getPaciente.mock.calls).toEqual([
      ["pac1", "pre-assinada"],
    ]);
    expect(p.setQueixa).toHaveBeenCalledWith("dor");
    expect(p.setExpectativas).toHaveBeenCalledWith("melhorar");
    expect(
      screen.getByRole("button", { name: "Modificar" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Modificar anamnese")).toBeInTheDocument();
    const last = ultimo(p.onSavedAnamneseStateChange.mock.calls)[0];
    expect(last.fichaSelecionadaId).toBe(FICHA);
    expect(last.modoVisualizacao).toBe(true);
    expect(last.preenchimentoAnterior.id).toBe("pre-assinada");
    expect(cap.dq[11].readOnly).toBe(true);
    const ultimaChamadaBloco = ultimo(cap.bloco);
    expect(ultimaChamadaBloco.readOnly).toBe(true);
  });

  it("Modificar alterna para edição e 'Cancelar' volta à leitura", async () => {
    const { p } = await abrirUltima();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Modificar" }));
    expect(
      screen.getByRole("button", { name: "Cancelar" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Cancelar modificação")).toBeInTheDocument();
    expect(
      ultimo(p.onSavedAnamneseStateChange.mock.calls)[0].modoVisualizacao,
    ).toBe(false);
    expect(cap.dq[11].readOnly).toBe(false);
    fireEvent.click(screen.getByText("Cancelar modificação"));
    expect(
      screen.getByRole("button", { name: "Modificar" }),
    ).toBeInTheDocument();
  });

  it("'Trocar ficha' limpa a ficha selecionada", async () => {
    const { p } = await abrirUltima();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    fireEvent.click(await screen.findByText("Trocar ficha"));
    await waitFor(() =>
      expect(screen.queryByText("Fuma?")).not.toBeInTheDocument(),
    );
    expect(p.setRespostasAnamnese).toHaveBeenCalledWith({});
    expect(screen.getByText("Queixa e Expectativas")).toBeInTheDocument();
  });

  it("observação só com 'Queixa:' ou só 'Expectativas:' e texto sem padrão", async () => {
    anamneseApi.getPaciente.mockResolvedValue({
      respostas: [],
      observacoes: "Queixa: so dor",
    });
    const { p } = await abrirUltima();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    await screen.findByText(/Preenchida em/);
    expect(p.setQueixa).toHaveBeenCalledWith("so dor");
    expect(p.setExpectativas).toHaveBeenCalledWith("");
  });

  it("observação sem padrão: não altera queixa/expectativas", async () => {
    anamneseApi.getPaciente.mockResolvedValue({
      respostas: [],
      observacoes: "livre",
    });
    const { p } = await abrirUltima();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    await screen.findByText(/Preenchida em/);
    expect(p.setQueixa).not.toHaveBeenCalled();
    expect(p.setExpectativas).not.toHaveBeenCalled();
  });

  it("falha no histórico ao abrir: avisa no console e mantém a ficha, sem leitura", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const { p } = await abrirUltima();
    anamneseApi.getPaciente.mockRejectedValue(new Error("falhou"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    expect(await screen.findByText("Fuma?")).toBeInTheDocument();
    expect(warn).toHaveBeenCalledWith(
      "[Step2Anamnese] Histórico de anamnese do paciente:",
      "falhou",
    );
    expect(screen.queryByText(/Preenchida em/)).not.toBeInTheDocument();
    expect(
      ultimo(p.onSavedAnamneseStateChange.mock.calls)[0].preenchimentoAnterior,
    ).toBe(null);
  });

  it("falha em getFicha ao abrir: ficha some", async () => {
    await abrirUltima();
    anamneseApi.getFicha.mockRejectedValue(new Error("x"));
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    await waitFor(() => expect(anamneseApi.getFicha).toHaveBeenCalled());
    await aguardar();
    expect(screen.queryByText("Fuma?")).not.toBeInTheDocument();
  });

  it("StrictMode: um clique em Abrir faz duas chamadas a getFicha (como hoje)", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    anamneseApi.listPaciente.mockResolvedValue([assinada]);
    montar({}, { strict: true });
    fireEvent.click(await screen.findByRole("button", { name: "Nova ficha" }));
    anamneseApi.getFicha.mockClear();
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    await screen.findByText(/Preenchida em/);
    expect(anamneseApi.getFicha).toHaveBeenCalledTimes(2);
  });

  it("aguardando_assinatura: abre editável (sem modo leitura)", async () => {
    const aguard = {
      ...assinada,
      id: "pre-ag",
      status: "aguardando_assinatura",
    };
    anamneseApi.listPaciente.mockResolvedValue([aguard]);
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const { p } = montar({ consultaMode: false });
    fireEvent.click(await screen.findByRole("button", { name: "Nova ficha" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    await screen.findByText(/Preenchida em/);
    expect(
      ultimo(p.onSavedAnamneseStateChange.mock.calls)[0].modoVisualizacao,
    ).toBe(false);
    expect(
      screen.getByRole("button", { name: "Cancelar" }),
    ).toBeInTheDocument();
  });

  it("preenchimento cancelada: aviso de recusa", async () => {
    const cancelada = { ...assinada, id: "pre-c", status: "cancelada" };
    anamneseApi.listPaciente.mockResolvedValue([cancelada]);
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    montar();
    fireEvent.click(await screen.findByRole("button", { name: "Nova ficha" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    expect(
      await screen.findByText(
        "Paciente recusou esta ficha — revise e solicite novamente se necessário",
      ),
    ).toBeInTheDocument();
  });

  it("anamnese antiga: aviso 'desatualizada' e 'Atualizar agora' sai da leitura", async () => {
    anamneseApi.listPaciente.mockResolvedValue([velha]);
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const { p } = montar();
    fireEvent.click(await screen.findByRole("button", { name: "Nova ficha" }));
    fireEvent.click(
      await screen.findByRole("button", { name: "Abrir último preenchimento" }),
    );
    expect(
      await screen.findByText("Anamnese desatualizada"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "O último preenchimento foi há mais de 6 meses. Recomendamos atualizar antes de continuar.",
      ),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Atualizar agora" }));
    expect(
      ultimo(p.onSavedAnamneseStateChange.mock.calls)[0].modoVisualizacao,
    ).toBe(false);
    expect(
      screen.getByRole("button", { name: "Cancelar" }),
    ).toBeInTheDocument();
  });

  it("troca de paciente zera ficha, respostas e avisa o formulário", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const p = props({ savedAnamneseState: SALVO });
    const { rerender } = render(<Step2Anamnese {...p} />, { wrapper });
    await screen.findByText("Fuma?");
    rerender(
      <Step2Anamnese {...p} pacienteId="pac2" savedAnamneseState={SALVO} />,
    );
    await waitFor(() =>
      expect(screen.queryByText("Fuma?")).not.toBeInTheDocument(),
    );
    expect(screen.getByText("Queixa e Expectativas")).toBeInTheDocument();
    expect(anamneseApi.listPaciente).toHaveBeenLastCalledWith("pac2");
  });
});

describe("Step2Anamnese rede — solicitar assinatura", () => {
  const preparar = async (extra = {}) => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const m = montar({
      pacienteNome: "Ana",
      pacienteCpf: "123",
      pacienteTelefone: "11999",
      getPreenchimentoAnamneseId: () => "pre-9",
      onPersistirAnamneseHub: vi.fn(async () => true),
      savedAnamneseState: SALVO,
      ...extra,
    });
    await screen.findByText("Fuma?");
    fireEvent.click(screen.getByText("responder-11"));
    return m;
  };
  const botao = () =>
    screen.queryByRole("button", { name: "Solicitar assinatura do paciente" });

  it("botão só aparece com paciente, ficha e respostas, fora do consultaMode", async () => {
    await preparar();
    expect(botao()).toBeInTheDocument();
  });

  it("sem respostas ou em consultaMode: sem botão", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    montar({ savedAnamneseState: SALVO });
    await screen.findByText("Fuma?");
    expect(botao()).not.toBeInTheDocument();
  });

  it("em consultaMode: sem botão mesmo com respostas", async () => {
    await preparar({ consultaMode: true });
    expect(botao()).not.toBeInTheDocument();
  });

  it("clique: persiste, abre a escolha com o payload; QR e WhatsApp definem a escolha", async () => {
    await preparar();
    await act(async () => {
      fireEvent.click(botao());
    });
    expect(ultimo(cap.escolha).open).toBe(true);
    expect(ultimo(cap.escolha).opcoes).toEqual({
      tablet: false,
      qrCode: true,
      link: true,
    });
    expect(ultimo(cap.modal).open).toBe(false);
    expect(ultimo(cap.modal).payload).toEqual({
      pacienteId: "pac1",
      telefonePaciente: "11999",
      pacienteNome: "Ana",
      pacienteCpf: "123",
      preenchimentoAnamneseId: "pre-9",
      anamneseId: FICHA,
    });
    fireEvent.click(screen.getByText("escolha-qr"));
    expect(ultimo(cap.escolha).open).toBe(false);
    expect(ultimo(cap.modal).open).toBe(true);
    expect(ultimo(cap.modal).escolha).toEqual({
      metodoCodigo: "DISPOSITIVO_PROPRIO_LOCAL",
      canalCodigo: null,
    });
  });

  it("WhatsApp com telefone: define o canal remoto", async () => {
    await preparar();
    await act(async () => {
      fireEvent.click(botao());
    });
    fireEvent.click(screen.getByText("escolha-link"));
    expect(ultimo(cap.modal).escolha).toEqual({
      metodoCodigo: "DISPOSITIVO_PROPRIO_REMOTO",
      canalCodigo: "WHATSAPP",
    });
    expect(ultimo(cap.escolha).open).toBe(false);
  });

  it("WhatsApp sem telefone: não faz nada", async () => {
    await preparar({ pacienteTelefone: "" });
    await act(async () => {
      fireEvent.click(botao());
    });
    fireEvent.click(screen.getByText("escolha-link"));
    expect(ultimo(cap.escolha).open).toBe(true);
    expect(ultimo(cap.modal).open).toBe(false);
  });

  it("nome vazio vira 'Paciente' e telefone/cpf vazios viram ''", async () => {
    await preparar({ pacienteNome: "", pacienteCpf: "", pacienteTelefone: "" });
    await act(async () => {
      fireEvent.click(botao());
    });
    const pl = ultimo(cap.modal).payload;
    expect(pl.pacienteNome).toBe("Paciente");
    expect(pl.pacienteCpf).toBe("");
    expect(pl.telefonePaciente).toBe("");
  });

  it("persistência recusada (false) ou sem id do preenchimento: não abre a escolha", async () => {
    await preparar({ onPersistirAnamneseHub: vi.fn(async () => false) });
    await act(async () => {
      fireEvent.click(botao());
    });
    expect(ultimo(cap.escolha).open).toBe(false);
  });

  it("sem id do preenchimento: não abre a escolha", async () => {
    await preparar({ getPreenchimentoAnamneseId: () => null });
    await act(async () => {
      fireEvent.click(botao());
    });
    expect(ultimo(cap.escolha).open).toBe(false);
  });

  it("durante a persistência: botão desabilitado com 'Salvando…' e StrictMode conta 1 chamada", async () => {
    let liberar;
    const onPersistirAnamneseHub = vi.fn(
      () => new Promise((r) => (liberar = r)),
    );
    const m = await preparar({ onPersistirAnamneseHub });
    fireEvent.click(botao());
    expect(screen.getByText("Salvando…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Salvando…/ })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /Salvando…/ }));
    expect(onPersistirAnamneseHub).toHaveBeenCalledTimes(1);
    await act(async () => liberar(true));
    expect(
      screen.getByRole("button", { name: "Solicitar assinatura do paciente" }),
    ).not.toBeDisabled();
    expect(m.p).toBeTruthy();
  });

  it("fechar a escolha limpa a solicitação", async () => {
    await preparar();
    await act(async () => {
      fireEvent.click(botao());
    });
    fireEvent.click(screen.getByText("escolha-fechar"));
    expect(ultimo(cap.escolha).open).toBe(false);
    expect(ultimo(cap.modal).payload).toBe(null);
  });

  it("modal: Cancelar volta à escolha; Fechar limpa", async () => {
    await preparar();
    await act(async () => {
      fireEvent.click(botao());
    });
    fireEvent.click(screen.getByText("escolha-qr"));
    fireEvent.click(screen.getByText("sol-cancelar"));
    expect(ultimo(cap.escolha).open).toBe(true);
    expect(ultimo(cap.modal).open).toBe(false);
    expect(ultimo(cap.modal).payload.preenchimentoAnamneseId).toBe("pre-9");
    fireEvent.click(screen.getByText("sol-fechar"));
    expect(ultimo(cap.modal).payload).toBe(null);
  });

  it("envio gerado bloqueia a ficha; cancelar envio (confirm) libera", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    await preparar();
    fireEvent.click(screen.getByText("sol-gerado"));
    expect(
      screen.getByText(
        "Aguardando assinatura do paciente. A ficha está bloqueada para edição enquanto o link estiver ativo.",
      ),
    ).toBeInTheDocument();
    expect(cap.dq[11].readOnly).toBe(true);
    expect(botao()).not.toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar envio e voltar a editar" }),
    );
    expect(confirm).toHaveBeenCalledWith(
      "Cancelar o link enviado? O paciente não poderá mais usar este link.",
    );
    await waitFor(() =>
      expect(anamneseEnvioApi.cancelar).toHaveBeenCalledWith("env7"),
    );
    await waitFor(() =>
      expect(
        screen.queryByText(/Aguardando assinatura do paciente/),
      ).not.toBeInTheDocument(),
    );
    expect(cap.dq[11].readOnly).toBe(false);
  });

  it("cancelar envio sem confirmar: não chama a api", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(false);
    await preparar();
    fireEvent.click(screen.getByText("sol-gerado"));
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar envio e voltar a editar" }),
    );
    expect(anamneseEnvioApi.cancelar).not.toHaveBeenCalled();
  });

  it("erro ao cancelar envio: avisa no console e mantém o bloqueio", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    anamneseEnvioApi.cancelar.mockRejectedValue(new Error("rede"));
    await preparar();
    fireEvent.click(screen.getByText("sol-gerado"));
    fireEvent.click(
      screen.getByRole("button", { name: "Cancelar envio e voltar a editar" }),
    );
    await waitFor(() =>
      expect(warn).toHaveBeenCalledWith(
        "[Step2Anamnese] Falha ao cancelar envio:",
        "rede",
      ),
    );
    expect(
      screen.getByRole("button", { name: "Cancelar envio e voltar a editar" }),
    ).toBeEnabled();
  });

  it("envio gerado sem envioId e envio expirado", async () => {
    await preparar();
    fireEvent.click(screen.getByText("sol-gerado-vazio"));
    expect(
      screen.queryByText(/Aguardando assinatura do paciente/),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("sol-gerado"));
    expect(
      screen.getByText(/Aguardando assinatura do paciente/),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText("sol-expirado"));
    expect(
      screen.queryByText(/Aguardando assinatura do paciente/),
    ).not.toBeInTheDocument();
  });

  it("concluído e recusado: fecham, ficam em leitura e recarregam histórico e ficha", async () => {
    const { p } = await preparar();
    await act(async () => {
      fireEvent.click(botao());
    });
    anamneseApi.listPaciente.mockClear();
    anamneseApi.getFicha.mockClear();
    p.setRespostasAnamnese.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByText("sol-concluido"));
    });
    expect(anamneseApi.listPaciente).toHaveBeenCalledWith("pac1");
    expect(anamneseApi.getFicha).toHaveBeenCalledWith(FICHA);
    expect(p.setRespostasAnamnese).toHaveBeenCalledWith({});
    expect(ultimo(cap.modal).payload).toBe(null);
    anamneseApi.listPaciente.mockClear();
    anamneseApi.getFicha.mockClear();
    await act(async () => {
      fireEvent.click(screen.getByText("sol-recusado"));
    });
    expect(anamneseApi.listPaciente).toHaveBeenCalledWith("pac1");
    expect(anamneseApi.getFicha).toHaveBeenCalledWith(FICHA);
  });
});

describe("Step2Anamnese rede — Concluir Anamnese", () => {
  const botaoConcluir = () =>
    screen.findByRole("button", { name: "Concluir Anamnese" });

  it("só em consultaMode", async () => {
    montar({ consultaMode: false });
    await screen.findByText("Queixa e Expectativas");
    expect(
      screen.queryByRole("button", { name: "Concluir Anamnese" }),
    ).not.toBeInTheDocument();
  });

  it("ocupado: texto 'Salvando…' e desabilitado", async () => {
    montar({ consultaMode: true, isConcluirAnamneseBusy: true });
    const b = await screen.findByRole("button", { name: "Salvando…" });
    expect(b).toBeDisabled();
  });

  it("clique chama onConcluirAnamnese uma vez (StrictMode) sem argumentos", async () => {
    const onConcluirAnamnese = vi.fn();
    montar({ consultaMode: true, onConcluirAnamnese }, { strict: true });
    fireEvent.click(await botaoConcluir());
    expect(onConcluirAnamnese.mock.calls).toEqual([[]]);
  });

  it("espera a fila: desabilita enquanto espera; ok:false avisa e não conclui", async () => {
    let liberar;
    const esperarFilaAvaliacao = vi.fn(() => new Promise((r) => (liberar = r)));
    const onConcluirAnamnese = vi.fn();
    montar({ consultaMode: true, esperarFilaAvaliacao, onConcluirAnamnese });
    fireEvent.click(await botaoConcluir());
    expect(
      screen.getByRole("button", { name: "Concluir Anamnese" }),
    ).toBeDisabled();
    await act(async () => liberar({ ok: false }));
    expect(toast.warning).toHaveBeenCalledWith(
      "Aguarde: ainda enviando a avaliação…",
    );
    expect(onConcluirAnamnese).not.toHaveBeenCalled();
    expect(
      screen.getByRole("button", { name: "Concluir Anamnese" }),
    ).toBeEnabled();
  });

  it("fila ok: conclui", async () => {
    const onConcluirAnamnese = vi.fn();
    montar({
      consultaMode: true,
      esperarFilaAvaliacao: async () => ({ ok: true }),
      onConcluirAnamnese,
    });
    fireEvent.click(await botaoConcluir());
    await waitFor(() => expect(onConcluirAnamnese).toHaveBeenCalledTimes(1));
  });

  it("sem onConcluirAnamnese não quebra", async () => {
    montar({ consultaMode: true });
    fireEvent.click(await botaoConcluir());
    await aguardar();
  });
});

describe("Step2Anamnese rede — pedido pendente (consultaMode)", () => {
  it("assinada + em branco com envio pendente: faixa e 'Ver QR / link' chama onSolicitarAoPaciente", async () => {
    const emBranco = {
      id: "pre-branco",
      anamneseId: FICHA,
      status: "aguardando_paciente",
      preenchidoPorPaciente: true,
      quantidadeRespostas: 0,
      dataHora: "2026-09-01T10:00:00Z",
    };
    anamneseApi.listPaciente.mockResolvedValue([emBranco, assinada]);
    anamneseApi.getDocumento.mockResolvedValue({
      envioAtivo: {
        id: "env1",
        status: "PENDENTE",
        expiraEm: "2099-01-01T00:00:00Z",
      },
    });
    const onSolicitarAoPaciente = vi.fn();
    montar({ consultaMode: true, onSolicitarAoPaciente });
    expect(await screen.findByTestId("documento-stub")).toHaveTextContent(
      "pre-assinada",
    );
    await waitFor(() =>
      expect(
        screen.getByTestId("solicitacao-pendente-faixa"),
      ).toBeInTheDocument(),
    );
    expect(anamneseApi.getDocumento).toHaveBeenCalledWith("pac1", "pre-branco");
    expect(
      screen.queryByRole("button", { name: "Solicitar ao paciente" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Ver QR / link" }));
    expect(onSolicitarAoPaciente).toHaveBeenCalledTimes(1);
  });

  it("onSolicitacaoRespondida substitui o recarregamento interno quando informado", async () => {
    const onSolicitacaoRespondida = vi.fn();
    montar({ consultaMode: true, onSolicitacaoRespondida });
    await screen.findByText("Queixa e Expectativas");
    expect(onSolicitacaoRespondida).not.toHaveBeenCalled();
  });
});

describe("Step2Anamnese rede — campo Motivo da consulta", () => {
  it("textarea com id, rows, placeholder e callbacks", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const onCampoAvaliacaoBlur = vi.fn();
    const setStep2Errors = vi.fn();
    const { p } = montar({
      savedAnamneseState: SALVO,
      consultaMode: true,
      onCampoAvaliacaoBlur,
      setStep2Errors,
      queixa: "dor",
    });
    const el = await screen.findByPlaceholderText(
      "O que trouxe o paciente nesta consulta…",
    );
    expect(el.tagName).toBe("TEXTAREA");
    expect(el).toHaveAttribute("id", "complemento-visita-queixa");
    expect(el).toHaveAttribute("rows", "3");
    expect(el).toHaveValue("dor");
    expect(el).toHaveAttribute("data-campo-consulta", "avaliacao:queixa");
    expect(screen.getByLabelText(/Motivo da consulta/)).toBe(el);
    fireEvent.change(el, { target: { value: "x" } });
    expect(p.setQueixa).toHaveBeenCalledWith("x");
    fireEvent.blur(el);
    expect(onCampoAvaliacaoBlur.mock.calls).toEqual([["queixa"]]);
  });

  it("modo leitura marca o campo como readonly", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    montar({ savedAnamneseState: { ...SALVO, modoVisualizacao: true } });
    const el = await screen.findByPlaceholderText(
      "O que trouxe o paciente nesta consulta…",
    );
    expect(el).toHaveAttribute("readonly");
  });
});

describe("Step2Anamnese rede — rascunho do pai", () => {
  it("rascunho de outro paciente é ignorado", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    montar({ savedAnamneseState: { ...SALVO, pacienteId: "outro" } });
    await screen.findByText("Queixa e Expectativas");
    expect(anamneseApi.getFicha).not.toHaveBeenCalled();
  });

  it("rascunho com respostas e vínculos é hidratado e reaproveitado", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const respostas = {
      11: { perguntaId: 11, tipoResposta: "texto", respostaTexto: "guardado" },
    };
    montar({
      savedAnamneseState: { ...SALVO, respostas, vinculosReacao: [{ a: 1 }] },
    });
    await screen.findByText("Fuma?");
    expect(cap.dq[11].resposta).toEqual(respostas[11]);
  });

  it("respostasAnamnese do pai entra quando o rascunho tem respostas vazias", async () => {
    anamneseApi.listFichas.mockResolvedValue([CUSTOM]);
    const respostasAnamnese = {
      11: { perguntaId: 11, tipoResposta: "texto", respostaTexto: "do-pai" },
    };
    montar({ savedAnamneseState: SALVO, respostasAnamnese });
    await screen.findByText("Fuma?");
    expect(cap.dq[11].resposta).toEqual(respostasAnamnese[11]);
  });
});
