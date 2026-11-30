import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Step3Evaluation } from "./Step3Evaluation.jsx";

const estado = vi.hoisted(() => ({
  painel: null,
  tabela: null,
  detalhe: vi.fn(),
}));

vi.mock("./mapeamento/MapeamentoFacialPanel.jsx", () => ({
  MapeamentoFacialPanel: (props) => {
    estado.painel = props;
    return <div data-testid="painel" />;
  },
}));
vi.mock("./mapeamento/PlanejamentoPacoteTabela.jsx", () => ({
  PlanejamentoPacoteTabela: (props) => {
    estado.tabela = props;
    return <div data-testid="tabela" />;
  },
}));
vi.mock("../../services/api.js", () => ({
  planejamentosApi: { detalhe: (...a) => estado.detalhe(...a) },
}));
vi.mock("../../utils/planejamentoSessoes.js", () => ({
  sessoesMapFromDetalhe: (det) => det?.mapa ?? {},
}));
vi.mock("../../utils/mapeamentoQuantidade.js", () => ({
  contaPontosProcedimento: (p) => `pontos:${JSON.stringify(p)}`,
  somaQuantidadeProcedimento: (p) => `soma:${JSON.stringify(p)}`,
}));

const resultado = (extra = {}) => ({
  planejamentoId: 77,
  itemIdByCatalogo: { c1: "i1" },
  procedimentosComPontos: [
    {
      catalogoProcedimentoSaudeId: "c1",
      nomeProcedimento: "Botox",
      pontosPorVista: { f: 1 },
    },
    {
      catalogoProcedimentoSaudeId: "c2",
      nomeProcedimento: "Fio",
      pontosPorVista: { g: 2 },
    },
  ],
  ...extra,
});

async function gerar(r) {
  await act(async () => {
    estado.painel.onGerarPlanoSuccess(r);
  });
}

describe("Step3Evaluation (rede)", () => {
  beforeEach(() => {
    estado.painel = null;
    estado.tabela = null;
    estado.detalhe.mockReset();
    estado.detalhe.mockResolvedValue({ mapa: { i1: { agendaId: "a0" } } });
  });
  afterEach(() => vi.restoreAllMocks());

  it("inicio: titulo, texto de mapear, painel com props repassadas e sem tabela", () => {
    const setObs = vi.fn();
    const cap = vi.fn();
    render(
      <Step3Evaluation
        observacoes="obs"
        setObservacoes={setObs}
        pacienteId="p1"
        roleUserId="r1"
        sidebarInsetPx={12}
        pendingCapture={{ x: 1 }}
        onCaptureConsumed={cap}
      />,
    );
    expect(screen.getByText("Avaliação e Mapeamento")).toBeTruthy();
    expect(
      screen.getByText(
        "Mapeie procedimentos por vista e gere o plano de tratamento",
      ),
    ).toBeTruthy();
    expect(screen.queryByTestId("tabela")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
    const p = estado.painel;
    expect(p.pacienteId).toBe("p1");
    expect(p.roleUserId).toBe("r1");
    expect(p.observacao).toBe("obs");
    expect(p.onObservacaoChange).toBe(setObs);
    expect(p.sidebarInsetPx).toBe(12);
    expect(p.pendingCapture).toEqual({ x: 1 });
    expect(p.onCaptureConsumed).toBe(cap);
    expect(typeof p.onGerarPlanoSuccess).toBe("function");
  });

  it("padroes: observacao vazia, ids nulos, inset 0", () => {
    render(<Step3Evaluation setObservacoes={() => {}} />);
    const p = estado.painel;
    expect(p.observacao).toBe("");
    expect(p.pacienteId).toBeNull();
    expect(p.roleUserId).toBeNull();
    expect(p.sidebarInsetPx).toBe(0);
    expect(p.pendingCapture).toBeNull();
  });

  it("consultaMode sem plano: botao Concluir Avaliacao chama o callback e fica desabilitado quando ocupado", () => {
    const concluir = vi.fn();
    const { rerender } = render(
      <Step3Evaluation
        consultaMode
        onConcluirAvaliacao={concluir}
        setObservacoes={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Concluir Avaliação" }));
    expect(concluir).toHaveBeenCalledTimes(1);
    rerender(
      <Step3Evaluation
        consultaMode
        isConcluirAvaliacaoBusy
        onConcluirAvaliacao={concluir}
        setObservacoes={() => {}}
      />,
    );
    const b = screen.getByRole("button", { name: "Salvando…" });
    expect(b.disabled).toBe(true);
  });

  it("consultaMode sem callback: clicar nao quebra", () => {
    render(<Step3Evaluation consultaMode setObservacoes={() => {}} />);
    fireEvent.click(screen.getByRole("button", { name: "Concluir Avaliação" }));
  });

  it("plano gerado: repassa ao pai, busca detalhe, monta linhas e troca o subtitulo", async () => {
    const onGerar = vi.fn();
    render(
      <Step3Evaluation
        onGerarPlanoSuccess={onGerar}
        setObservacoes={() => {}}
        profissionalLogadoNome="Dra Ana"
        roleUserId="r1"
      />,
    );
    const r = resultado();
    await gerar(r);
    expect(onGerar).toHaveBeenCalledWith(r);
    expect(estado.detalhe).toHaveBeenCalledWith("77");
    await waitFor(() =>
      expect(estado.tabela.linhas[0].sessao).toEqual({ agendaId: "a0" }),
    );
    expect(
      screen.getByText("Revise o plano do pacote e agende os procedimentos"),
    ).toBeTruthy();
    expect(estado.tabela.profissionalLogadoNome).toBe("Dra Ana");
    expect(estado.tabela.roleUserIdLogado).toBe("r1");
    expect(estado.tabela.linhas).toEqual([
      {
        catalogoProcedimentoSaudeId: "c1",
        nomeProcedimento: "Botox",
        pontosMapeados: 'pontos:{"f":1}',
        quantidadeTotal: 'soma:{"f":1}',
        planejamentoItemId: "i1",
        sessao: { agendaId: "a0" },
      },
      {
        catalogoProcedimentoSaudeId: "c2",
        nomeProcedimento: "Fio",
        pontosMapeados: 'pontos:{"g":2}',
        quantidadeTotal: 'soma:{"g":2}',
        planejamentoItemId: null,
        sessao: null,
      },
    ]);
    expect(screen.queryByText(/já possui um plano ativo/)).toBeNull();
  });

  it("plano parcial mostra o aviso; resultado sem planejamentoId nao cria tabela nem busca", async () => {
    render(<Step3Evaluation setObservacoes={() => {}} />);
    await gerar({ procedimentosComPontos: [] });
    expect(screen.queryByTestId("tabela")).toBeNull();
    expect(estado.detalhe).not.toHaveBeenCalled();
    await gerar({ planejamentoId: 5, partial: 1 });
    expect(screen.getByText(/já possui um plano ativo/)).toBeTruthy();
    expect(estado.tabela.linhas).toEqual([]);
    expect(estado.detalhe).toHaveBeenCalledWith("5");
  });

  it("falha ao sincronizar detalhe so avisa no console", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    estado.detalhe.mockRejectedValue(new Error("x"));
    render(<Step3Evaluation setObservacoes={() => {}} />);
    await gerar(resultado());
    await waitFor(() => expect(aviso).toHaveBeenCalled());
    expect(aviso.mock.calls[0][0]).toBe("Falha ao sincronizar planejamento:");
    expect(screen.getByTestId("tabela")).toBeTruthy();
  });

  it("agendar linha: sem item nao faz nada; com item grava a sessao e ressincroniza", async () => {
    const agendar = vi.fn();
    render(
      <Step3Evaluation
        onAgendarPlanejamentoItem={agendar}
        setObservacoes={() => {}}
      />,
    );
    await gerar(resultado());
    await waitFor(() => expect(estado.detalhe).toHaveBeenCalledTimes(1));
    act(() => estado.tabela.onAgendarLinha({ planejamentoItemId: null }));
    act(() => estado.tabela.onAgendarLinha(null));
    expect(agendar).not.toHaveBeenCalled();
    const linha = estado.tabela.linhas[0];
    act(() => estado.tabela.onAgendarLinha(linha));
    expect(agendar).toHaveBeenCalledTimes(1);
    expect(agendar.mock.calls[0][0]).toBe(linha);
    estado.detalhe.mockResolvedValue({ mapa: {} });
    act(() =>
      agendar.mock.calls[0][1]({
        agendaId: "a9",
        dataAgendamento: "2026-10-02",
        horaInicio: "10:00",
        horaFim: "10:30",
        profissionalRoleUserId: "ru",
        extra: 1,
      }),
    );
    expect(estado.tabela.linhas[0].sessao).toEqual({
      agendaId: "a9",
      dataAgendamento: "2026-10-02",
      horaInicio: "10:00",
      horaFim: "10:30",
      statusCodigo: "AGENDADO",
      profissionalRoleUserId: "ru",
    });
    expect(estado.detalhe).toHaveBeenCalledTimes(2);
    expect(estado.detalhe).toHaveBeenLastCalledWith("77");
  });

  it("agendar sem callback do pai nao quebra", async () => {
    render(<Step3Evaluation setObservacoes={() => {}} />);
    await gerar(resultado());
    act(() => estado.tabela.onAgendarLinha({ planejamentoItemId: "i1" }));
  });

  it("rodape com plano: Avancar para Termos entrega o snapshot; consulta usa Concluir", async () => {
    const avancar = vi.fn();
    const concluir = vi.fn();
    const { rerender } = render(
      <Step3Evaluation onStepComplete={avancar} setObservacoes={() => {}} />,
    );
    await gerar(resultado({ partial: true }));
    fireEvent.click(
      screen.getByRole("button", { name: "Avançar para Termos" }),
    );
    expect(avancar).toHaveBeenCalledWith({
      planejamentoId: 77,
      itemIdByCatalogo: { c1: "i1" },
      procedimentosComPontos: resultado().procedimentosComPontos,
      partial: true,
    });
    rerender(
      <Step3Evaluation
        consultaMode
        onConcluirAvaliacao={concluir}
        onStepComplete={avancar}
        setObservacoes={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Concluir Avaliação" }));
    expect(concluir).toHaveBeenCalledTimes(1);
    expect(avancar).toHaveBeenCalledTimes(1);
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("rodape com plano: ocupado so desabilita em consultaMode; sem onStepComplete nao quebra", async () => {
    const { rerender } = render(
      <Step3Evaluation isConcluirAvaliacaoBusy setObservacoes={() => {}} />,
    );
    await gerar(resultado());
    const b = screen.getByRole("button", { name: "Avançar para Termos" });
    expect(b.disabled).toBe(false);
    fireEvent.click(b);
    rerender(
      <Step3Evaluation
        consultaMode
        isConcluirAvaliacaoBusy
        setObservacoes={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Salvando…" }).disabled).toBe(
      true,
    );
  });
});
