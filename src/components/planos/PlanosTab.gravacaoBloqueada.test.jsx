import React from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PlanosTab } from "./PlanosTab.jsx";

const h = vi.hoisted(() => ({ tl: null }));

vi.mock("../../services/api.js", () => ({
  planejamentosApi: {
    listarPorPaciente: vi.fn(),
    detalhe: vi.fn(),
    criar: vi.fn(),
    adicionarItem: vi.fn(),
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
vi.mock("../../contexts/useToast.js", () => ({
  useToast: () => ({ error: vi.fn(), success: vi.fn(), info: vi.fn(), warning: vi.fn() }),
}));
vi.mock("./PlanoVisitasTimeline.jsx", () => ({
  PlanoVisitasTimeline: (p) => {
    h.tl = p;
    return null;
  },
}));

const { planejamentosApi } = await import("../../services/api.js");

const plano = {
  id: "00000000-0000-0000-0000-000000000001",
  statusCodigo: "ativo",
  itens: [{ id: "a", catalogoNome: "Botox" }],
};

async function esperar() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 40));
  });
}

describe("PlanosTab · gravacaoBloqueada (consulta aberta é de outro paciente)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    h.tl = null;
    planejamentosApi.listarPorPaciente.mockResolvedValue([plano]);
    planejamentosApi.detalhe.mockResolvedValue(plano);
    planejamentosApi.criar.mockResolvedValue(plano);
  });
  afterEach(cleanup);

  it.each([
    [true, 0],
    [false, 1],
  ])("gravacaoBloqueada=%s: Novo plano chama a API %i vez", async (bloqueada, chamadas) => {
    render(
      <PlanosTab variant="consulta" pacienteId="p1" paciente={{ status: "ativo" }} gravacaoBloqueada={bloqueada} />,
    );
    await esperar();
    const botao = screen.queryByRole("button", { name: /novo plano/i });
    if (botao) fireEvent.click(botao);
    await esperar();
    expect(planejamentosApi.criar).toHaveBeenCalledTimes(chamadas);
    expect([h.tl.canCrud, h.tl.canBaixa, h.tl.canReagendar, h.tl.canAgendar]).toEqual(
      bloqueada ? [false, false, false, false] : [true, true, true, true],
    );
  });

  it("bloqueada, a sincronização automática da avaliação não cria plano nem item", async () => {
    planejamentosApi.listarPorPaciente.mockResolvedValue([]);
    render(
      <PlanosTab
        variant="consulta"
        pacienteId="p1"
        paciente={{ status: "ativo" }}
        destinoAvaliacao="plano"
        procedimentosAvaliados={[{ id: "x", nomeProcedimento: "Botox" }]}
        gravacaoBloqueada
      />,
    );
    await esperar();
    expect(planejamentosApi.criar).not.toHaveBeenCalled();
    expect(planejamentosApi.adicionarItem).not.toHaveBeenCalled();
  });
});
