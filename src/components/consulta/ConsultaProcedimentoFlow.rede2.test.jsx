import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import "@testing-library/jest-dom";
import { ConsultaProcedimentoFlow } from "./ConsultaProcedimentoFlow.jsx";

const props = vi.hoisted(() => ({ s4: null, s5: null }));
vi.mock("../journey/Step4LGPD.jsx", () => ({
  Step4Procedimento: (p) => {
    props.s4 = p;
    return <div>step4</div>;
  },
}));
vi.mock("../journey/Step5Finalization.jsx", () => ({
  Step5Finalization: (p) => {
    props.s5 = p;
    return <div>step5</div>;
  },
}));

let toast;
const base = () => ({
  nomeProcedimento: "Botox",
  setNomeProcedimento: () => {},
  setNomeProcedimentoCatalogoId: () => {},
  setProcedimentoDoCatalogo: () => {},
  catalogoId: "cat-1",
  observacoesExecucao: "obs",
  setObservacoesExecucao: () => {},
  procedureCapturedPhotos: [],
  procedurePhotoMax: 8,
  toast,
});
const IR = /Ir para Finalização e Orientações/i;
const FIN = /Finalizar Atendimento/i;

describe("rede · fluxo do procedimento (caixa-preta)", () => {
  beforeEach(() => {
    toast = { error: vi.fn(), success: vi.fn() };
    props.s4 = null;
    props.s5 = null;
  });

  it("sem procedimento: avisa, marca erros e não sai do registro", async () => {
    const setStep4Errors = vi.fn();
    render(
      <ConsultaProcedimentoFlow
        {...base()}
        nomeProcedimento="  "
        setStep4Errors={setStep4Errors}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: IR }));
    await waitFor(() =>
      expect(setStep4Errors).toHaveBeenCalledWith({
        nomeProcedimento: true,
        catalogoId: true,
      }),
    );
    expect(toast.error).toHaveBeenCalledWith(
      "Selecione o procedimento no catálogo para continuar.",
    );
    expect(screen.getByText("step4")).toBeInTheDocument();
  });

  it("validação de termos recusada mantém o registro; aceita avança e limpa erros", async () => {
    const setStep4Errors = vi.fn();
    const valida = vi
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    render(
      <ConsultaProcedimentoFlow
        {...base()}
        setStep4Errors={setStep4Errors}
        onValidarTermosCatalogo={valida}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: IR }));
    await waitFor(() =>
      expect(valida).toHaveBeenCalledWith(["cat-1"], "Botox"),
    );
    expect(screen.getByText("step4")).toBeInTheDocument();
    expect(setStep4Errors).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: IR }));
    await screen.findByText("step5");
    expect(setStep4Errors).toHaveBeenCalledWith({});
  });

  it("repassa ao Step4 e ao Step5 os mesmos campos", async () => {
    render(
      <ConsultaProcedimentoFlow
        {...base()}
        procedimentosLote={[{ itemId: "i1", nomeProcedimento: "X" }]}
      />,
    );
    expect(Object.keys(props.s4).sort()).toMatchInlineSnapshot(`
      [
        "activeProcedimentoIndex",
        "catalogoId",
        "consentimentosAguardandoExecucao",
        "execucaoBloqueadaPorTermos",
        "fotosAvaliacao",
        "itemId",
        "journeyPlanejamentoCtx",
        "mapaState",
        "nomeProcedimento",
        "observacoesExecucao",
        "onClearMapaCaptureIntent",
        "onEnsureProcedimento",
        "onIrParaTermosGate",
        "onMapaCaptureConsumed",
        "onObservacaoExecucaoBlur",
        "onPrepareMapaCapture",
        "onProcedureAnnotatePhoto",
        "onProcedureFotoCategoriaSync",
        "onProcedureOpenCamera",
        "onProcedureRemovePhoto",
        "onProcedureUploadFiles",
        "onValidarTermosCatalogo",
        "pacienteIdForProcedures",
        "pendingMapaCapture",
        "planejamentoId",
        "planejamentoItemId",
        "procedimentoFeitoId",
        "procedimentosComPontos",
        "procedimentosSessao",
        "procedureCapturedPhotos",
        "procedurePhotoMax",
        "resolucao",
        "roleUserId",
        "setActiveProcedimentoIndex",
        "setNomeProcedimento",
        "setNomeProcedimentoCatalogoId",
        "setObservacoesExecucao",
        "setProcedimentoDoCatalogo",
        "setProcedimentosSessao",
        "setStep4Errors",
        "sidebarInsetPx",
        "step4Errors",
        "termosValidando",
        "titulosTermosFaltantes",
        "urlArquivoReserva",
      ]
    `);
    expect(props.s4.itemId).toBe("i1");
    fireEvent.click(screen.getByRole("button", { name: IR }));
    await screen.findByText("step5");
    expect(Object.keys(props.s5).sort()).toMatchInlineSnapshot(`
      [
        "alertasAlergia",
        "alertasAnamnese",
        "fotosAvaliacao",
        "fotosProcedimento",
        "itensOrientacoes",
        "itensSemOrientacaoMarcada",
        "nomeProcedimento",
        "nomeUsuario",
        "observacoesProcedimento",
        "onAnnotateEvaluationPhoto",
        "onAnnotateProcedurePhoto",
        "pacienteCpf",
        "pacienteIdade",
        "pacienteNome",
        "patAssinaturaTimestamp",
        "procedimentosLote",
        "procedureDateIso",
        "profAssinaturaTimestamp",
        "profissionalAssinaturaDataUrl",
        "queixa",
        "setOrientacoesDoItem",
        "setStep5Errors",
        "step5Errors",
        "telefonePaciente",
        "termoAssinaturaDataUrl",
        "termoTitulo",
      ]
    `);
    expect(props.s5.nomeProcedimento).toBe("Botox");
    expect(props.s5.observacoesProcedimento).toBe("obs");
    expect(props.s5.alertasAnamnese).toEqual([]);
    expect(props.s5.procedimentosLote).toEqual([
      { itemId: "i1", nomeProcedimento: "X" },
    ]);
  });

  it("orientação pendente: botão desabilitado com o nome no title", async () => {
    render(
      <ConsultaProcedimentoFlow
        {...base()}
        itensOrientacoes={[{ nome: "Peeling" }, {}]}
        itensSemOrientacaoMarcada={[0, 1]}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: IR }));
    const b = await screen.findByRole("button", {
      name: /Confirme as orientações para finalizar/i,
    });
    expect(b).toBeDisabled();
    expect(b).toHaveAttribute(
      "title",
      "Marque ao menos uma orientação em: Peeling, Procedimento 2",
    );
  });

  it("termos pendentes na hora de finalizar: avisa e não encerra", async () => {
    const encerrar = vi.fn();
    const { rerender } = render(
      <ConsultaProcedimentoFlow {...base()} encerrarAtendimento={encerrar} />,
    );
    fireEvent.click(screen.getByRole("button", { name: IR }));
    await screen.findByText("step5");
    rerender(
      <ConsultaProcedimentoFlow
        {...base()}
        execucaoBloqueadaPorTermos
        encerrarAtendimento={encerrar}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: FIN }));
    expect(toast.error).toHaveBeenCalledWith(
      "Assine os termos obrigatórios antes de finalizar o procedimento.",
    );
    expect(encerrar).not.toHaveBeenCalled();
  });

  it("falha ao encerrar mostra o aviso de erro", async () => {
    const encerrar = vi.fn().mockRejectedValue(new Error("x"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ConsultaProcedimentoFlow {...base()} encerrarAtendimento={encerrar} />,
    );
    fireEvent.click(screen.getByRole("button", { name: IR }));
    fireEvent.click(await screen.findByRole("button", { name: FIN }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Erro ao finalizar atendimento. Verifique os dados.",
      ),
    );
    expect(encerrar).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toBeInstanceOf(Error);
    log.mockRestore();
  });

  it("finalizar sem encerrarAtendimento não faz nada nem avisa", async () => {
    render(<ConsultaProcedimentoFlow {...base()} />);
    fireEvent.click(screen.getByRole("button", { name: IR }));
    fireEvent.click(await screen.findByRole("button", { name: FIN }));
    expect(toast.error).not.toHaveBeenCalled();
    expect(screen.getByText("step5")).toBeInTheDocument();
  });

  it("falha ao confirmar o lote: aviso de erro e modal fechado", async () => {
    const encerrar = vi.fn().mockRejectedValue(new Error("x"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    render(
      <ConsultaProcedimentoFlow
        {...base()}
        procedimentosLote={[
          { catalogoProcedimentoSaudeId: "a", nomeProcedimento: "A" },
          { catalogoProcedimentoSaudeId: "b", nomeProcedimento: "B" },
        ]}
        encerrarAtendimento={encerrar}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: IR }));
    fireEvent.click(await screen.findByRole("button", { name: FIN }));
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Confirmar e Finalizar Atendimento/i,
      }),
    );
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Erro ao finalizar atendimento. Verifique os dados.",
      ),
    );
    expect(
      screen.queryByText(/Conferência de Procedimentos do Atendimento/i),
    ).not.toBeInTheDocument();
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});
