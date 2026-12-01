import React, { useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom";
import {
  limparAmbienteSnapshot,
  prepararAmbienteSnapshot,
  assentar,
} from "../../test/snapshotConsulta.jsx";
import {
  termosApi,
  termoAssinaturaApi,
  organizacaoApi,
} from "../../services/api.js";
import { SignatureFullscreenModal, Step3Termos } from "./Step4LGPD.jsx";

// Rede caixa-preta: desenho da assinatura e botões da coluna do paciente.
vi.mock("../../services/api.js", async (importOriginal) => {
  const { apiVazia } = await import("../../test/snapshotConsulta.jsx");
  return apiVazia(await importOriginal());
});
vi.mock("../../contexts/OrgContext", async (importOriginal) => {
  const { orgComTodasPermissoes } =
    await import("../../test/snapshotConsulta.jsx");
  const { PERMISSOES } = await import("../../constants/permissoes.js");
  return orgComTodasPermissoes(
    await importOriginal(),
    Object.values(PERMISSOES),
  );
});

const noop = () => {};

describe("SignatureFullscreenModal: desenho", () => {
  let chamadas;
  beforeEach(() => {
    chamadas = [];
    const ctx = new Proxy(
      {},
      {
        get:
          (_alvo, nome) =>
          (...args) =>
            chamadas.push([nome, ...args]),
        set: () => true,
      },
    );
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx);
    vi.spyOn(HTMLCanvasElement.prototype, "toDataURL").mockReturnValue(
      "data:img",
    );
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  const montar = (props) => {
    const canvasRef = { current: null };
    const hasStrokeRef = { current: false };
    const onConfirm = vi.fn();
    const tela = render(
      <SignatureFullscreenModal
        open
        title="T"
        onClose={noop}
        canvasRef={canvasRef}
        hasStrokeRef={hasStrokeRef}
        onConfirm={onConfirm}
        {...props}
      />,
    );
    chamadas.length = 0;
    return { ...tela, canvasRef, hasStrokeRef, onConfirm };
  };
  const nomes = () => chamadas.map((c) => c[0]);
  const confirmar = () => screen.getByRole("button", { name: /Confirmar/ });
  const limpar = () => screen.getByRole("button", { name: /Limpar/ });
  const ponteiro = (alvo, tipo) => {
    const evento = new MouseEvent(tipo, {
      bubbles: true,
      cancelable: true,
      clientX: 5,
      clientY: 7,
    });
    fireEvent(alvo, evento);
    return evento;
  };

  it("pincel desenha só entre apertar e soltar, e confirmar entrega a imagem", () => {
    const { canvasRef, hasStrokeRef, onConfirm } = montar();
    const canvas = canvasRef.current;
    ponteiro(canvas, "pointermove");
    expect(chamadas).toEqual([]);
    expect(confirmar()).toBeDisabled();

    const aperto = ponteiro(canvas, "pointerdown");
    expect(nomes()).toEqual(["beginPath", "moveTo"]);
    expect(chamadas[1]).toEqual(["moveTo", 5, 7]);
    expect(aperto.defaultPrevented).toBe(false);
    expect(hasStrokeRef.current).toBe(true);
    expect(confirmar()).toBeEnabled();

    chamadas.length = 0;
    const passo = ponteiro(canvas, "pointermove");
    expect(chamadas).toEqual([["lineTo", 5, 7], ["stroke"]]);
    expect(passo.defaultPrevented).toBe(false);

    chamadas.length = 0;
    ponteiro(canvas, "pointerup");
    ponteiro(canvas, "pointermove");
    expect(chamadas).toEqual([]);

    fireEvent.click(confirmar());
    expect(onConfirm.mock.calls).toEqual([["data:img"]]);
  });

  it("limpar apaga o traço e desliga a confirmação", () => {
    const { canvasRef, hasStrokeRef, onConfirm } = montar();
    ponteiro(canvasRef.current, "pointerdown");
    fireEvent.click(limpar());
    expect(hasStrokeRef.current).toBe(false);
    expect(nomes()).toContain("clearRect");
    expect(confirmar()).toBeDisabled();
    chamadas.length = 0;
    ponteiro(canvasRef.current, "pointermove");
    expect(chamadas).toEqual([]);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("salvando não aceita traço", () => {
    const { canvasRef, hasStrokeRef } = montar({ saving: true });
    ponteiro(canvasRef.current, "pointerdown");
    expect(chamadas).toEqual([]);
    expect(hasStrokeRef.current).toBe(false);
  });
});

function Harness() {
  const [assinados, setAssinados] = useState([]);
  const [pendentes, setPendentes] = useState(["t1"]);
  return (
    <Step3Termos
      setTermoLido={noop}
      termoAssinaturaDataUrl=""
      setTermoAssinaturaDataUrl={noop}
      setTermoAssinado={noop}
      profissionalAssinaturaDataUrl="data:p"
      setProfissionalAssinaturaDataUrl={noop}
      setStep4Errors={noop}
      termosAssinados={assinados}
      setTermosAssinados={setAssinados}
      termosPendentesIds={pendentes}
      setTermosPendentesIds={setPendentes}
      termoTitulo=""
      termoConteudo=""
      onTermoChange={noop}
      onAssinaturaSalva={noop}
      pacienteId="pac-1"
      roleUserId="ru-1"
      termosDaConsulta={[]}
    />
  );
}

describe("Step3Termos: desfazer a recusa", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    prepararAmbienteSnapshot();
    termosApi.list.mockResolvedValue([
      { id: "t1", titulo: "Termo Um", conteudo: "Texto um.", ativo: true },
    ]);
    termosApi.resolver.mockResolvedValue(null);
    organizacaoApi.getMinhas.mockResolvedValue([]);
    termoAssinaturaApi.listarPorPaciente.mockResolvedValue([]);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    limparAmbienteSnapshot();
  });

  it("o botão do aviso desfaz a recusa e devolve o botão de recusar", async () => {
    termoAssinaturaApi.criar.mockReturnValue(new Promise(() => {}));
    render(<Harness />);
    fireEvent.click(
      (await screen.findAllByRole("button", { name: "Ler e Assinar" }))[0],
    );
    await assentar();
    const aviso = () => document.querySelector("[data-recusa=paciente]");
    expect(aviso()).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Recusar a assinar" }));
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Sim, registrar recusa" }),
      );
    });
    expect(aviso()).not.toBeNull();
    expect(termoAssinaturaApi.criar).toHaveBeenCalledTimes(1);
    await act(async () => {
      fireEvent.click(aviso().parentElement.querySelector("button"));
    });
    expect(aviso()).toBeNull();
    expect(
      screen.getByRole("button", { name: "Recusar a assinar" }),
    ).toBeInTheDocument();
    expect(termoAssinaturaApi.criar).toHaveBeenCalledTimes(1);
  });
});
