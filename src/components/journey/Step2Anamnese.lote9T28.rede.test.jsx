// Rede caixa-preta: o que o passo entrega ao salvar uma resposta e a marca de obrigatória.
import React from "react";
import { act, render, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Step2Anamnese } from "./Step2Anamnese.jsx";
import { ToastContext } from "../../contexts/toastContext.js";

const perguntas = vi.hoisted(() => ({}));
vi.mock("../../services/api", () => ({
  anamneseApi: {
    listFichas: vi.fn().mockResolvedValue([]),
    listPaciente: vi.fn().mockResolvedValue([]),
    getFicha: vi.fn().mockResolvedValue({
      id: "f1",
      nome: "F",
      itens: [true, false, undefined, "S"].map((obrigatorio, i) => ({
        id: `it${i + 1}`,
        ordem: i + 1,
        obrigatorio,
        pergunta: { id: i + 1, tipoResposta: "texto" },
      })),
    }),
    getPaciente: vi
      .fn()
      .mockResolvedValue({ respostas: [], observacoes: null }),
    getDocumento: vi.fn().mockResolvedValue({ envioAtivo: null }),
  },
  anamneseEnvioApi: {},
  getOrgId: () => null,
  setOrgId: () => {},
}));
vi.mock("../../hooks/usePerfilClinico", () => ({
  usePerfilClinico: () => ({
    state: {},
    save: vi.fn(),
    reacoesAdversas: [],
    tiposByCodigo: {},
  }),
}));
vi.mock("../perfil-clinico/PerfilClinicoBloco", () => ({
  PerfilClinicoBloco: () => null,
}));
vi.mock("../anamnese/DynamicQuestion.jsx", () => ({
  DynamicQuestion: (props) => {
    perguntas[props.pergunta.id] = props;
    return null;
  },
}));

const toast = {
  toast() {},
  success() {},
  error() {},
  warning() {},
  info() {},
  dismiss() {},
};

async function montar(estado = {}, extra = {}) {
  render(
    <Step2Anamnese
      pacienteId="p"
      savedAnamneseState={{
        pacienteId: "p",
        fichaSelecionadaId: "f1",
        respostas: {},
        ...estado,
      }}
      setRespostasAnamnese={() => {}}
      onSavedAnamneseStateChange={() => {}}
      {...extra}
    />,
    {
      wrapper: ({ children }) => (
        <ToastContext.Provider value={toast}>{children}</ToastContext.Provider>
      ),
    },
  );
  await waitFor(() => expect(perguntas[4]).toBeDefined());
}

describe("Step2Anamnese — resposta e obrigatória", () => {
  beforeEach(() => Object.keys(perguntas).forEach((k) => delete perguntas[k]));

  it.each([false, true])(
    "obrigatoria vira booleano (modo leitura: %s)",
    async (modoVisualizacao) => {
      await montar({ modoVisualizacao });
      expect([1, 2, 3, 4].map((id) => perguntas[id].obrigatorio)).toEqual([
        true,
        false,
        false,
        true,
      ]);
    },
  );

  it("salva depois do rascunho, com a chave em texto e uma cópia da resposta", async () => {
    const ordem = [];
    const salvar = vi.fn(() => ordem.push("salvar"));
    const rascunho = vi.fn(() => ordem.push("rascunho"));
    await montar(
      {},
      { salvarRespostaAnamnese: salvar, onSavedAnamneseStateChange: rascunho },
    );
    ordem.length = 0;
    const resposta = { perguntaId: 2, respostaTexto: undefined, extra: "v" };
    await act(async () => perguntas[2].onChange(resposta));

    expect(ordem).toEqual(["rascunho", "salvar"]);
    expect(salvar).toHaveBeenCalledTimes(1);
    const [chave, copia, ...resto] = salvar.mock.calls[0];
    expect(chave).toBe("2");
    expect(copia).not.toBe(resposta);
    expect(copia).toStrictEqual(resposta);
    expect(resto).toEqual([]);
    expect(rascunho.mock.lastCall[0].respostas["2"]).toStrictEqual(resposta);
  });
});
