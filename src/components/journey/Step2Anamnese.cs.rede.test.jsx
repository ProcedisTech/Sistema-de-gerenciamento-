// @vitest-environment jsdom
import React, { StrictMode, createRef } from "react";
import { act, render, screen } from "@testing-library/react";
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

describe("Step2Anamnese cs-rede — ficha do rascunho carregada ao montar", () => {
  it("sucesso: pede a ficha uma vez, mostra 'Carregando perguntas...' e depois as perguntas", async () => {
    let liberar;
    anamneseApi.getFicha.mockReturnValue(new Promise((r) => (liberar = r)));
    montar({ savedAnamneseState: SALVO });
    await screen.findByText("Carregando perguntas...");
    expect(anamneseApi.getFicha.mock.calls).toEqual([[FICHA]]);
    await act(async () => liberar(fichaComPerguntas));
    await screen.findByText("Fuma?");
    // como hoje: o 'finally' chega depois do novo estado e o carregando fica aceso
    expect(screen.getByText("Carregando perguntas...")).toBeInTheDocument();
    expect(anamneseApi.getFicha).toHaveBeenCalledTimes(1);
  });

  it("falha: volta ao formulário de queixa, sem pergunta e sem carregando", async () => {
    let negar;
    anamneseApi.getFicha.mockReturnValue(new Promise((_, r) => (negar = r)));
    montar({ savedAnamneseState: SALVO });
    await screen.findByText("Carregando perguntas...");
    await act(async () => negar(new Error("x")));
    await screen.findByText("Queixa e Expectativas");
    expect(screen.queryByText("Fuma?")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Carregando perguntas..."),
    ).not.toBeInTheDocument();
    expect(anamneseApi.getFicha).toHaveBeenCalledTimes(1);
  });

  it("resposta vazia (null): trata como falha", async () => {
    let liberar;
    anamneseApi.getFicha.mockReturnValue(new Promise((r) => (liberar = r)));
    montar({ savedAnamneseState: SALVO });
    await screen.findByText("Carregando perguntas...");
    await act(async () => liberar(null));
    await screen.findByText("Queixa e Expectativas");
    expect(
      screen.queryByText("Carregando perguntas..."),
    ).not.toBeInTheDocument();
    expect(anamneseApi.getFicha).toHaveBeenCalledTimes(1);
  });

  it("desmontar antes de resolver: nada é gravado depois", async () => {
    let liberar;
    anamneseApi.getFicha.mockReturnValue(new Promise((r) => (liberar = r)));
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = montar({ savedAnamneseState: SALVO });
    await screen.findByText("Carregando perguntas...");
    unmount();
    await act(async () => liberar(fichaComPerguntas));
    expect(erro).not.toHaveBeenCalled();
  });

  it("falha depois de desmontar: nada é gravado", async () => {
    let negar;
    anamneseApi.getFicha.mockReturnValue(new Promise((_, r) => (negar = r)));
    const erro = vi.spyOn(console, "error").mockImplementation(() => {});
    const { unmount } = montar({ savedAnamneseState: SALVO });
    await screen.findByText("Carregando perguntas...");
    unmount();
    await act(async () => negar(new Error("x")));
    expect(erro).not.toHaveBeenCalled();
  });

  it("StrictMode: uma chamada (como hoje) e as perguntas aparecem", async () => {
    montar({ savedAnamneseState: SALVO }, { strict: true });
    await screen.findByText("Fuma?");
    expect(anamneseApi.getFicha.mock.calls).toEqual([[FICHA]]);
  });

  it("sem ficha no rascunho: não pede a ficha", async () => {
    montar({ savedAnamneseState: { pacienteId: "pac1", respostas: {} } });
    await screen.findByText("Queixa e Expectativas");
    expect(anamneseApi.getFicha).not.toHaveBeenCalled();
  });
});
