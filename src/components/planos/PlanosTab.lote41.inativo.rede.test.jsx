import React from "react";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PlanosTab } from "./PlanosTab.jsx";

const h = vi.hoisted(() => ({ tl: null, toast: null }));

vi.mock("../../services/api.js", () => ({
  planejamentosApi: {
    listarPorPaciente: vi.fn(),
    detalhe: vi.fn(),
    atualizarItem: vi.fn(),
    adicionarItem: vi.fn(),
    removerItem: vi.fn(),
    alterarStatus: vi.fn(),
    criar: vi.fn(),
    salvar: vi.fn(),
  },
  procedimentosApi: { byPaciente: vi.fn().mockResolvedValue([]) },
  pacientesGaleriaApi: { list: vi.fn().mockResolvedValue([]) },
  pacientesApi: { get: vi.fn().mockResolvedValue({}) },
  termosApi: { resolver: vi.fn().mockResolvedValue({ faltantes: [] }) },
  getApiErrorDetail: () => "",
}));
vi.mock("../../hooks/useProcedimentosOptions.js", () => ({
  useProcedimentosOptions: () => ({ options: [], loading: false }),
}));
vi.mock("../../hooks/usePapel.js", () => ({
  usePapel: () => ({ canEditPrecosOrcados: true }),
}));
vi.mock("../hooks/useFusoClinica.js", () => ({
  useFusoClinica: () => ({ fuso: "America/Sao_Paulo" }),
}));
vi.mock("../../contexts/useToast.js", () => ({ useToast: () => h.toast }));
vi.mock("./PlanoVisitasTimeline.jsx", () => ({
  PlanoVisitasTimeline: (p) => {
    h.tl = p;
    return null;
  },
}));

const { planejamentosApi } = await import("../../services/api.js");

const A = "11111111-1111-1111-1111-111111111111";
const plano = {
  id: "00000000-0000-0000-0000-000000000001",
  planejamentoId: "00000000-0000-0000-0000-000000000001",
  statusCodigo: "ativo",
  itens: [
    {
      id: A,
      planejamentoItemId: A,
      catalogoProcedimentoSaudeId: "c1",
      catalogoNome: "Botox",
      valorOrcado: 1,
      statusItem: null,
    },
  ],
};

async function esperar(ms = 60) {
  await act(async () => {
    await new Promise((r) => setTimeout(r, ms));
  });
}

async function montar(variant, inativo) {
  const onStart = vi.fn();
  const onSel = vi.fn();
  const onAgendar = vi.fn();
  const paciente = inativo ? { id: "p1", status: "inativo" } : { id: "p1" };
  render(
    <PlanosTab
      variant={variant}
      pacienteId="p1"
      paciente={paciente}
      roleUserId="r"
      onStartAttendance={onStart}
      onSelectProcedimentoParaConsulta={onSel}
      onAgendarItem={onAgendar}
    />,
  );
  await esperar(80);
  return { onStart, onSel, onAgendar };
}

function semAvisoNemApi() {
  for (const k of ["success", "error", "info", "warning"]) {
    expect(h.toast[k]).not.toHaveBeenCalled();
  }
  expect(planejamentosApi.salvar).not.toHaveBeenCalled();
  expect(planejamentosApi.criar).not.toHaveBeenCalled();
}

describe("PlanosTab · lote 41 · paciente inativo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.tl = null;
    h.toast = {
      success: vi.fn(),
      error: vi.fn(),
      info: vi.fn(),
      warning: vi.fn(),
    };
    planejamentosApi.listarPorPaciente.mockResolvedValue([plano]);
    planejamentosApi.detalhe.mockResolvedValue(plano);
    planejamentosApi.salvar.mockResolvedValue(plano);
    if (!window.matchMedia) {
      window.matchMedia = vi.fn().mockImplementation((q) => ({
        matches: false,
        media: q,
        addListener() {},
        removeListener() {},
        addEventListener() {},
        removeEventListener() {},
        dispatchEvent() {},
      }));
    }
  });

  it("inativo repassa as quatro permissões falsas ao cronograma", async () => {
    for (const variant of ["profile", "consulta"]) {
      await montar(variant, true);
      expect(h.tl).toMatchObject({
        canCrud: false,
        canBaixa: false,
        canReagendar: false,
        canAgendar: false,
      });
    }
  });

  it("inativo, perfil: iniciar item e iniciar visita voltam em silêncio", async () => {
    const { onStart } = await montar("profile", true);
    const r1 = await h.tl.onIniciarAtendimentoItem(plano.itens[0], plano);
    const r2 = await h.tl.onIniciarAtendimentoVisita(
      { numero: 1, itens: [plano.itens[0]] },
      plano,
    );
    expect(r1).toBeUndefined();
    expect(r2).toBeUndefined();
    expect(onStart).not.toHaveBeenCalled();
    semAvisoNemApi();
  });

  it("inativo, consulta: iniciar item e visita não escolhem procedimento", async () => {
    const { onSel, onStart } = await montar("consulta", true);
    await h.tl.onIniciarAtendimentoItem(plano.itens[0], plano);
    await h.tl.onIniciarAtendimentoVisita(
      { numero: 1, itens: [plano.itens[0]] },
      plano,
    );
    expect(onSel).not.toHaveBeenCalled();
    expect(onStart).not.toHaveBeenCalled();
    semAvisoNemApi();
  });

  it("ativo, perfil: os mesmos disparos chamam onStartAttendance", async () => {
    const { onStart } = await montar("profile", false);
    await act(async () => h.tl.onIniciarAtendimentoItem(plano.itens[0], plano));
    expect(onStart).toHaveBeenCalledTimes(1);
    await act(async () =>
      h.tl.onIniciarAtendimentoVisita(
        { numero: 1, itens: [plano.itens[0]] },
        plano,
      ),
    );
    expect(onStart).toHaveBeenCalledTimes(2);
  });

  it("ativo, consulta: iniciar item escolhe o procedimento", async () => {
    const { onSel } = await montar("consulta", false);
    await act(async () => h.tl.onIniciarAtendimentoItem(plano.itens[0], plano));
    expect(onSel).toHaveBeenCalledTimes(1);
  });

  it('inativo: "Agendar juntos" abre, mas escolher a data não agenda, não avisa e deixa o menu aberto', async () => {
    const { onAgendar } = await montar("profile", true);
    await act(async () => h.tl.onToggleSelecao(A));
    await esperar(30);
    expect(
      screen.queryByRole("button", { name: /iniciar selecionados/i }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /agendar juntos/i }));
    await esperar(30);
    fireEvent.click(screen.getByText("Amanhã"));
    await esperar(60);
    expect(onAgendar).not.toHaveBeenCalled();
    semAvisoNemApi();
    expect(screen.getByText("Em 7 dias")).toBeTruthy();
  });

  it("ativo: o mesmo caminho agenda e fecha o menu", async () => {
    const { onAgendar } = await montar("profile", false);
    await act(async () => h.tl.onToggleSelecao(A));
    await esperar(30);
    fireEvent.click(screen.getByRole("button", { name: /agendar juntos/i }));
    await esperar(30);
    fireEvent.click(screen.getByText("Amanhã"));
    await esperar(60);
    expect(onAgendar).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Em 7 dias")).toBeNull();
  });

  it('inativo, consulta: não há "Novo plano"', async () => {
    await montar("consulta", true);
    expect(screen.queryByRole("button", { name: /novo plano/i })).toBeNull();
  });
});
